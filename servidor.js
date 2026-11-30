import express from "express";
import { resolve } from "node:path";
import session from "express-session";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { conectar } from "./BD/conexao.js";
import MapeadorUsuarioSQL from "./BD/Mapeador_Usario_SQL.js";
import MapeadorConteudoSQL from "./BD/Mapeador_Conteudo_SQL.js";

const app = express();
const caminho = (arquivo) => fileURLToPath(new URL(arquivo, import.meta.url));

app.use(express.json({ limit: "5mb" }));
app.use(session({
    secret: randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax" }
}));

app.get("/", (_req, res) => res.redirect("/Visao/index.html"));
app.use("/Visao", express.static(caminho("./Visao")));
app.use("/Controlador", express.static(caminho("./Controlador")));
app.get("/app.js", (_req, res) => res.sendFile(caminho("./app.js")));

const derivarSenha = promisify(scrypt);
const opcoesSenha = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const EMAIL_ADMIN = "randola@randola";
const SENHA_ADMIN = process.env.ADMIN_PASSWORD;

async function criarHash(senha) {
    const sal = randomBytes(16).toString("hex");
    const hash = await derivarSenha(senha, sal, 64, opcoesSenha);
    return sal + ":" + hash.toString("hex");
}

async function senhaConfere(senha, valorSalvo) {
    const [sal, hash] = valorSalvo.split(":");
    if (!sal || !hash) return false;

    const esperado = Buffer.from(hash, "hex");
    const recebido = await derivarSenha(senha, sal, 64, opcoesSenha);
    return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}

function comBanco(acao) {
    return async (req, res) => {
        const conexao = await conectar();
        try {
            await acao(req, res, conexao);
        } finally {
            await conexao.end();
        }
    };
}

async function emTransacao(conexao, acao) {
    await conexao.query("BEGIN");
    try {
        const resultado = await acao();
        await conexao.query("COMMIT");
        return resultado;
    } catch (erro) {
        await conexao.query("ROLLBACK");
        throw erro;
    }
}

function exigeLogin(req, res, next) {
    if (!req.session.usuarioId) {
        return res.status(401).json({ erro: "Entre na sua conta." });
    }
    next();
}

app.param("planoId", validarId);
app.param("postId", validarId);
app.param("comentarioId", validarId);

function validarId(req, res, next, valor) {
    if (!Number.isSafeInteger(Number(valor)) || Number(valor) <= 0) {
        return res.status(400).json({ erro: "Identificador inválido." });
    }
    next();
}

const texto = (valor) => typeof valor === "string" ? valor.trim() : "";

app.post("/api/cadastro", comBanco(async (req, res, conexao) => {
    const nome = texto(req.body?.nome);
    const email = texto(req.body?.email);
    const senha = req.body?.senha;

    if (email.toLowerCase() === EMAIL_ADMIN) {
        return res.status(409).json({ erro: "Este e-mail está reservado." });
    }

    if (!nome || !email || typeof senha !== "string" || !senha) {
        return res.status(400).json({ erro: "Preencha nome, e-mail e senha." });
    }

    const hash = await criarHash(senha);
    const mapeador = new MapeadorUsuarioSQL(conexao);
    const usuario = await emTransacao(conexao, async () => {
        const criado = await mapeador.inserir(nome, email, hash);
        if (criado) {
            await conexao.query(
                "INSERT INTO feed (id_dono) VALUES ($1)",
                [criado.id_usuario]
            );
        }
        return criado;
    });

    if (!usuario) {
        return res.status(409).json({ erro: "Este e-mail já está cadastrado." });
    }

    res.status(201).json(usuario);
}));

app.post("/api/login", comBanco(async (req, res, conexao) => {
    const emailInformado = texto(req.body?.email);
    const email = emailInformado.toLowerCase() === EMAIL_ADMIN
        ? EMAIL_ADMIN
        : emailInformado;
    const senha = req.body?.senha;
    const mapeador = new MapeadorUsuarioSQL(conexao);
    let usuario = await mapeador.buscar(email);

    if (email === EMAIL_ADMIN && !SENHA_ADMIN) {
        return res.status(503).json({
            erro: "O administrador não foi configurado no servidor."
        });
    }

    if (email === EMAIL_ADMIN && senha === SENHA_ADMIN && !usuario) {
        usuario = await emTransacao(conexao, async () => {
            const criado = await mapeador.inserirAdministrador(
                "Randola",
                EMAIL_ADMIN,
                await criarHash(SENHA_ADMIN)
            );
            if (criado) {
                await conexao.query(
                    "INSERT INTO feed (id_dono) VALUES ($1)",
                    [criado.id_usuario]
                );
            }
            return criado;
        });

        if (!usuario) {
            usuario = await mapeador.buscar(EMAIL_ADMIN);
        }
    }

    if (email === EMAIL_ADMIN && usuario && Number(usuario.tipo) !== 2) {
        return res.status(409).json({
            erro: "O e-mail reservado do administrador já está em uso."
        });
    }

    if (!usuario || typeof senha !== "string" || !(await senhaConfere(senha, usuario.senha))) {
        return res.status(401).json({ erro: "E-mail ou senha incorretos." });
    }

    await promisify(req.session.regenerate.bind(req.session))();
    req.session.usuarioId = usuario.id_usuario;
    req.session.usuarioTipo = Number(usuario.tipo);
    res.json({ id: usuario.id_usuario, nome: usuario.nome, tipo: usuario.tipo });
}));

app.post("/api/sair", (req, res, next) => {
    req.session.destroy((erro) => {
        if (erro) return next(erro);
        res.clearCookie("connect.sid");
        res.sendStatus(204);
    });
});

app.get("/api/dados", exigeLogin, comBanco(async (req, res, conexao) => {
    const dados = await new MapeadorConteudoSQL(conexao).carregarDados(req.session.usuarioId);
    res.json(dados);
}));

app.post("/api/planos", exigeLogin, comBanco(async (req, res, conexao) => {
    const nome = texto(req.body?.nome);
    const descricao = texto(req.body?.descricao);
    const preco = req.body?.preco;

    if (!nome || !Number.isFinite(preco) || preco < 0) {
        return res.status(400).json({ erro: "Informe um nome e um preço válido." });
    }

    await new MapeadorConteudoSQL(conexao)
        .criarPlano(req.session.usuarioId, nome, descricao, preco);
    res.sendStatus(204);
}));

app.delete("/api/planos/:planoId", exigeLogin, comBanco(async (req, res, conexao) => {
    const removido = await new MapeadorConteudoSQL(conexao).deletarPlano(
        req.session.usuarioId,
        Number(req.params.planoId)
    );

    if (!removido) {
        return res.status(404).json({ erro: "Plano não encontrado." });
    }

    res.sendStatus(204);
}));

app.post("/api/posts", exigeLogin, comBanco(async (req, res, conexao) => {
    const titulo = texto(req.body?.titulo);
    const conteudo = texto(req.body?.texto);
    const imagem = req.body?.imagem ?? null;

    if (!titulo || !conteudo || (imagem !== null && typeof imagem !== "string")) {
        return res.status(400).json({ erro: "Preencha título e texto da publicação." });
    }

    const planoId = req.body?.planoId;
    await emTransacao(conexao, async () => {
        const mapeador = new MapeadorConteudoSQL(conexao);
        const criado = await mapeador.criarPost(req.session.usuarioId, titulo, conteudo, imagem);
        if (planoId && !(await mapeador.vincular(req.session.usuarioId, Number(planoId), criado.rows[0].id_post))) {
            const erro = new Error("Plano inválido para esta publicação.");
            erro.status = 403;
            throw erro;
        }
    });
    res.sendStatus(204);
}));

app.delete("/api/posts/:postId", exigeLogin, comBanco(async (req, res, conexao) => {
    const removido = await new MapeadorConteudoSQL(conexao).deletarPost(
        req.session.usuarioId,
        Number(req.params.postId),
        req.session.usuarioTipo === 2
    );

    if (!removido) {
        return res.status(404).json({ erro: "Publicação não encontrada." });
    }

    res.sendStatus(204);
}));

app.post("/api/posts/:postId/curtida", exigeLogin, comBanco(async (req, res, conexao) => {
    const resultado = await emTransacao(conexao, () =>
        new MapeadorConteudoSQL(conexao).curtir(
            req.session.usuarioId,
            Number(req.params.postId)
        )
    );

    if (!resultado) {
        return res.status(404).json({ erro: "Publicação não encontrada ou indisponível." });
    }

    res.json(resultado);
}));

app.delete("/api/posts/:postId/curtida", exigeLogin, comBanco(async (req, res, conexao) => {
    const resultado = await emTransacao(conexao, () =>
        new MapeadorConteudoSQL(conexao).descurtir(
            req.session.usuarioId,
            Number(req.params.postId)
        )
    );

    if (!resultado) {
        return res.status(404).json({ erro: "Publicação não encontrada." });
    }

    res.json(resultado);
}));

app.post("/api/posts/:postId/comentarios", exigeLogin, comBanco(async (req, res, conexao) => {
    const conteudo = texto(req.body?.conteudo);
    if (!conteudo) {
        return res.status(400).json({ erro: "O comentário não pode ficar vazio." });
    }
    const comentarioPaiId = req.body?.comentarioPaiId ?? null;
    if (
        comentarioPaiId !== null &&
        (!Number.isSafeInteger(comentarioPaiId) || comentarioPaiId <= 0)
    ) {
        return res.status(400).json({ erro: "Comentário pai inválido." });
    }

    const comentario = await new MapeadorConteudoSQL(conexao).comentar(
        req.session.usuarioId,
        Number(req.params.postId),
        conteudo,
        comentarioPaiId
    );
    if (!comentario) {
        return res.status(404).json({ erro: "Publicação não encontrada ou indisponível." });
    }

    res.status(201).json(comentario);
}));

app.delete("/api/comentarios/:comentarioId", exigeLogin, comBanco(async (req, res, conexao) => {
    const resultado = await emTransacao(conexao, () =>
        new MapeadorConteudoSQL(conexao).deletarComentario(
            req.session.usuarioId,
            Number(req.params.comentarioId)
        )
    );

    if (!resultado) {
        return res.status(404).json({ erro: "Comentário não encontrado." });
    }
    if (resultado.temRespostas) {
        return res.status(409).json({
            erro: "Não é possível excluir um comentário que possui respostas."
        });
    }

    res.sendStatus(204);
}));

app.post("/api/planos/:planoId/posts/:postId", exigeLogin, comBanco(async (req, res, conexao) => {
    const ok = await new MapeadorConteudoSQL(conexao).vincular(
        req.session.usuarioId, Number(req.params.planoId), Number(req.params.postId)
    );
    if (!ok) return res.status(403).json({ erro: "Não foi possível vincular o post." });
    res.sendStatus(204);
}));

app.delete("/api/planos/:planoId/posts/:postId", exigeLogin, comBanco(async (req, res, conexao) => {
    const ok = await new MapeadorConteudoSQL(conexao).desvincular(
        req.session.usuarioId,
        Number(req.params.planoId),
        Number(req.params.postId)
    );
    if (!ok) {
        return res.status(404).json({ erro: "Vínculo não encontrado." });
    }
    res.sendStatus(204);
}));

app.post("/api/planos/:planoId/assinatura", exigeLogin, comBanco(async (req, res, conexao) => {
    const ok = await new MapeadorConteudoSQL(conexao)
        .assinar(req.session.usuarioId, Number(req.params.planoId));
    if (!ok) return res.status(404).json({ erro: "Plano não encontrado." });
    res.sendStatus(204);
}));

app.delete("/api/planos/:planoId/assinatura", exigeLogin, comBanco(async (req, res, conexao) => {
    const ok = await new MapeadorConteudoSQL(conexao)
        .desassinar(req.session.usuarioId, Number(req.params.planoId));
    if (!ok) return res.status(404).json({ erro: "Assinatura não encontrada." });
    res.sendStatus(204);
}));

app.post("/api/feed/recarregar", exigeLogin, comBanco(async (req, res, conexao) => {
    const mapeador = new MapeadorConteudoSQL(conexao);
    const posts = await emTransacao(conexao, () =>
        mapeador.recarregarFeed(
            req.session.usuarioId,
            req.session.usuarioTipo === 2
        )
    );
    res.json(posts);
}));

app.use((erro, _req, res, next) => {
    if (res.headersSent) return next(erro);
    if (erro.type === "entity.too.large") {
        return res.status(413).json({ erro: "A imagem é grande demais." });
    }

    console.error(erro);
    res.status(erro.status ?? 500).json({ erro: erro.status ? erro.message : "Falha ao acessar o banco. Confira o PostgreSQL e a senha no terminal." });
});

export default app;

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
    app.listen(3000, "127.0.0.1", () => console.log("Abra http://127.0.0.1:3000"));
}

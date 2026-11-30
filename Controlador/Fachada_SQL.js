export default class FachadaSQL {
    constructor() {
        this.conta = null;
        this.planos = [];
        this.erro = "";
    }

    async requisitar(caminho, metodo = "GET", corpo) {
        this.erro = "";

        try {
            const resposta = await fetch(`/api${caminho}`, {
                method: metodo,
                ...(corpo === undefined ? {} : {
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(corpo)
                })
            });

            if (resposta.status === 204) return true;

            const dados = await resposta.json();

            if (!resposta.ok) {
                this.erro = dados.erro ?? "Não foi possível concluir a operação.";
                return null;
            }

            return dados;
        } catch {
            this.erro = "Não foi possível conversar com o servidor.";
            return null;
        }
    }

    Registrar(nome, email, senha) {
        return this.requisitar("/cadastro", "POST", { nome, email, senha });
    }

    async Login(email, senha) {
        const usuario = await this.requisitar("/login", "POST", { email, senha });
        if (!usuario) return null;

        const conta = { ...usuario, feed: { posts: [] } };
        if (!await this.carregarDados(conta)) return null;

        this.conta = conta;
        return conta;
    }

    async carregarDados(conta = this.conta) {
        const dados = await this.requisitar("/dados");
        if (!dados || !conta) return false;

        this.planos = dados.planos;

        for (const plano of this.planos) {
            plano.posts = dados.posts.filter(post => post.planos.includes(plano.id));
        }

        conta.posts = dados.posts;
        conta.planosCriados = this.planos.filter(plano => plano.autor.id === conta.id);
        conta.planosAssinados = this.planos.filter(plano => plano.assinado);
        return true;
    }

    pesquisar(termo) {
        const busca = termo.toLowerCase();
        return this.planos.filter(plano =>
            plano.autor.id !== this.conta.id &&
            (plano.nome.toLowerCase().includes(busca) ||
             plano.descricao.toLowerCase().includes(busca))
        );
    }

    async gravar(caminho, corpo) {
        const resultado = await this.requisitar(caminho, "POST", corpo);
        if (!resultado) return false;
        return this.carregarDados();
    }

    criaPlano(nome, descricao, preco) {
        return this.gravar("/planos", { nome, descricao, preco });
    }

    criaPost(titulo, texto, imagem, planoId) {
        return this.gravar("/posts", { titulo, texto, imagem, planoId });
    }

    vincularPostAoPlano(planoId, postId) {
        return this.gravar(`/planos/${planoId}/posts/${postId}`);
    }

    AssinarPlano(planoId) {
        return this.gravar(`/planos/${planoId}/assinatura`);
    }

    async RecarregarFeed() {
        const posts = await this.requisitar("/feed/recarregar", "POST");
        if (!posts || !this.conta) return false;

        this.conta.feed.posts = posts;
        return true;
    }

    async Sair() {
        if (!await this.requisitar("/sair", "POST")) return false;

        this.conta = null;
        this.planos = [];
        return true;
    }
}

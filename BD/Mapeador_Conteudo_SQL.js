export default class MapeadorConteudoSQL {
    constructor(conexao) {
        this.conexao = conexao;
    }

    async carregarDados(usuarioId) {
        const { rows: planos } = await this.conexao.query(
            `SELECT pl.id_plano AS id, pl.nome, pl.descricao, pl.preco,
                    json_build_object('id', u.id_usuario, 'nome', u.nome) AS autor,
                    EXISTS (
                        SELECT 1 FROM usuario_plano_assinado a
                        WHERE a.id_plano = pl.id_plano AND a.id_usuario = $1
                    ) AS assinado
             FROM plano pl
             JOIN usuario u ON u.id_usuario = pl.id_autor
             ORDER BY pl.id_plano`,
            [usuarioId]
        );

        const { rows: posts } = await this.conexao.query(
            `SELECT p.id_post AS id, p.titulo, p.texto, p.imagem,
                    json_build_object('id', u.id_usuario, 'nome', u.nome) AS autor,
                    ARRAY(
                        SELECT v.id_plano FROM post_plano v
                        WHERE v.id_post = p.id_post
                    ) AS planos
             FROM post p
             JOIN usuario u ON u.id_usuario = p.id_autor
             WHERE p.id_autor = $1
             ORDER BY p.id_post`,
            [usuarioId]
        );

        return { planos, posts };
    }

    criarPlano(autorId, nome, descricao, preco) {
        return this.conexao.query(
            `INSERT INTO plano (id_autor, nome, descricao, preco)
             VALUES ($1, $2, $3, $4)`,
            [autorId, nome, descricao, preco]
        );
    }

    criarPost(autorId, titulo, texto, imagem) {
        return this.conexao.query(
            `INSERT INTO post (id_autor, titulo, texto, imagem)
             VALUES ($1, $2, $3, $4) RETURNING id_post`,
            [autorId, titulo, texto, imagem]
        );
    }

    async vincular(usuarioId, planoId, postId) {
        const permitido = await this.conexao.query(
            `SELECT 1
             FROM plano pl
             JOIN post p ON p.id_autor = pl.id_autor
             WHERE pl.id_plano = $1 AND p.id_post = $2 AND pl.id_autor = $3`,
            [planoId, postId, usuarioId]
        );

        if (!permitido.rowCount) return false;

        await this.conexao.query(
            `INSERT INTO post_plano (id_plano, id_post)
             VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [planoId, postId]
        );

        return true;
    }

    async assinar(usuarioId, planoId) {
        const plano = await this.conexao.query(
            "SELECT 1 FROM plano WHERE id_plano = $1",
            [planoId]
        );

        if (!plano.rowCount) return false;

        await this.conexao.query(
            `INSERT INTO usuario_plano_assinado (id_usuario, id_plano)
             VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [usuarioId, planoId]
        );

        return true;
    }

    async recarregarFeed(usuarioId) {
        const { rows: [feed] } = await this.conexao.query(
            "SELECT id_feed FROM feed WHERE id_dono = $1 FOR UPDATE",
            [usuarioId]
        );

        if (!feed) return [];

        await this.conexao.query(
            "DELETE FROM feed_post WHERE id_feed = $1",
            [feed.id_feed]
        );

        await this.conexao.query(
            `INSERT INTO feed_post (id_feed, id_post)
             SELECT DISTINCT $1::integer, v.id_post
             FROM usuario_plano_assinado a
             JOIN post_plano v ON v.id_plano = a.id_plano
             WHERE a.id_usuario = $2`,
            [feed.id_feed, usuarioId]
        );

        const { rows } = await this.conexao.query(
            `SELECT p.id_post AS id, p.titulo, p.texto, p.imagem,
                    json_build_object('id', u.id_usuario, 'nome', u.nome) AS autor
             FROM feed_post f
             JOIN post p ON p.id_post = f.id_post
             JOIN usuario u ON u.id_usuario = p.id_autor
             WHERE f.id_feed = $1
             ORDER BY random()`,
            [feed.id_feed]
        );

        return rows;
    }
}

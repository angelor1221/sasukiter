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
            `SELECT p.id_post AS id, p.titulo, p.texto, p.imagem, p.curtidas,
                    json_build_object('id', u.id_usuario, 'nome', u.nome) AS autor,
                    EXISTS (
                        SELECT 1 FROM usuario_post_curtido c
                        WHERE c.id_post = p.id_post AND c.id_usuario = $1
                    ) AS curtido,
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

        return { planos, posts: await this.anexarComentarios(posts) };
    }

    async anexarComentarios(posts) {
        if (!posts.length) return posts;

        const postIds = posts.map(post => post.id);
        const { rows: comentarios } = await this.conexao.query(
            `SELECT c.id_comentario AS id, c.conteudo,
                    c.id_post AS "postId",
                    c.id_comentario_pai AS "parentId",
                    json_build_object('id', u.id_usuario, 'nome', u.nome) AS autor
             FROM comentario c
             JOIN usuario u ON u.id_usuario = c.id_autor
             WHERE c.id_post = ANY($1::integer[])
             ORDER BY c.id_comentario`,
            [postIds]
        );

        const comentariosPorPost = new Map(postIds.map(id => [id, []]));
        const comentariosPorId = new Map(
            comentarios.map(comentario => [
                comentario.id,
                { ...comentario, comentarios: [] }
            ])
        );
        comentarios.forEach(comentario => {
            const comentarioAnexado = comentariosPorId.get(comentario.id);
            if (comentario.parentId === null) {
                comentariosPorPost.get(comentario.postId).push(comentarioAnexado);
            } else {
                comentariosPorId.get(comentario.parentId)?.comentarios.push(
                    comentarioAnexado
                );
            }
        });
        posts.forEach(post => {
            post.comentarios = comentariosPorPost.get(post.id);
        });

        return posts;
    }

    criarPlano(autorId, nome, descricao, preco) {
        return this.conexao.query(
            `INSERT INTO plano (id_autor, nome, descricao, preco)
             VALUES ($1, $2, $3, $4)`,
            [autorId, nome, descricao, preco]
        );
    }

    async deletarPlano(autorId, planoId) {
        const resultado = await this.conexao.query(
            `DELETE FROM plano
             WHERE id_plano = $1 AND id_autor = $2
             RETURNING id_plano`,
            [planoId, autorId]
        );

        return resultado.rowCount > 0;
    }

    criarPost(autorId, titulo, texto, imagem) {
        return this.conexao.query(
            `INSERT INTO post (id_autor, titulo, texto, imagem)
             VALUES ($1, $2, $3, $4) RETURNING id_post`,
            [autorId, titulo, texto, imagem]
        );
    }

    async deletarPost(usuarioId, postId, ehAdministrador = false) {
        const resultado = await this.conexao.query(
            `DELETE FROM post
             WHERE id_post = $1 AND ($3::boolean OR id_autor = $2)
             RETURNING id_post`,
            [postId, usuarioId, ehAdministrador]
        );

        return resultado.rowCount > 0;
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

    async desvincular(usuarioId, planoId, postId) {
        const resultado = await this.conexao.query(
            `DELETE FROM post_plano AS pp
             USING plano AS pl, post AS p
             WHERE pp.id_plano = $1 AND pp.id_post = $2
               AND pl.id_plano = pp.id_plano AND pl.id_autor = $3
               AND p.id_post = pp.id_post AND p.id_autor = $3
             RETURNING pp.id_post`,
            [planoId, postId, usuarioId]
        );

        return resultado.rowCount > 0;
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

    async desassinar(usuarioId, planoId) {
        const resultado = await this.conexao.query(
            `DELETE FROM usuario_plano_assinado
             WHERE id_usuario = $1 AND id_plano = $2
             RETURNING id_plano`,
            [usuarioId, planoId]
        );

        return resultado.rowCount > 0;
    }

    async curtir(usuarioId, postId) {
        const { rows: [post] } = await this.conexao.query(
            `SELECT p.id_post, p.curtidas
             FROM post p
             WHERE p.id_post = $1
               AND (
                    p.id_autor = $2
                    OR EXISTS (
                        SELECT 1
                        FROM post_plano pp
                        JOIN usuario_plano_assinado a
                          ON a.id_plano = pp.id_plano
                        WHERE pp.id_post = p.id_post
                          AND a.id_usuario = $2
                    )
               )
             FOR UPDATE OF p`,
            [postId, usuarioId]
        );

        if (!post) return null;

        const curtida = await this.conexao.query(
            `INSERT INTO usuario_post_curtido (id_usuario, id_post)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING
             RETURNING id_post`,
            [usuarioId, postId]
        );

        let curtidas = post.curtidas;
        if (curtida.rowCount) {
            const atualizacao = await this.conexao.query(
                `UPDATE post
                 SET curtidas = curtidas + 1
                 WHERE id_post = $1
                 RETURNING curtidas`,
                [postId]
            );
            curtidas = atualizacao.rows[0].curtidas;
        }

        return { curtidas, curtido: true };
    }

    async descurtir(usuarioId, postId) {
        const { rows: [post] } = await this.conexao.query(
            `SELECT id_post, curtidas
             FROM post
             WHERE id_post = $1
             FOR UPDATE`,
            [postId]
        );

        if (!post) return null;

        const curtida = await this.conexao.query(
            `DELETE FROM usuario_post_curtido
             WHERE id_usuario = $1 AND id_post = $2
             RETURNING id_post`,
            [usuarioId, postId]
        );

        let curtidas = post.curtidas;
        if (curtida.rowCount) {
            const atualizacao = await this.conexao.query(
                `UPDATE post
                 SET curtidas = GREATEST(curtidas - 1, 0)
                 WHERE id_post = $1
                 RETURNING curtidas`,
                [postId]
            );
            curtidas = atualizacao.rows[0].curtidas;
        }

        return { curtidas, curtido: false };
    }

    async comentar(usuarioId, postId, conteudo, comentarioPaiId = null) {
        const { rows: [comentario] } = await this.conexao.query(
            `WITH comentario_criado AS (
                INSERT INTO comentario (
                    conteudo, id_autor, id_post, id_comentario_pai
                )
                SELECT $3, $1, p.id_post, $4::integer
                FROM post p
                WHERE p.id_post = $2
                  AND (
                        p.id_autor = $1
                        OR EXISTS (
                            SELECT 1
                            FROM post_plano pp
                            JOIN usuario_plano_assinado a
                              ON a.id_plano = pp.id_plano
                            WHERE pp.id_post = p.id_post
                              AND a.id_usuario = $1
                        )
                  )
                  AND (
                        $4::integer IS NULL
                        OR EXISTS (
                            SELECT 1
                            FROM comentario pai
                            WHERE pai.id_comentario = $4::integer
                              AND pai.id_post = p.id_post
                        )
                  )
                RETURNING id_comentario, conteudo, id_autor, id_post,
                          id_comentario_pai
             )
             SELECT c.id_comentario AS id, c.conteudo,
                    c.id_post AS "postId",
                    c.id_comentario_pai AS "parentId",
                    json_build_object('id', u.id_usuario, 'nome', u.nome) AS autor
             FROM comentario_criado c
             JOIN usuario u ON u.id_usuario = c.id_autor`,
            [usuarioId, postId, conteudo, comentarioPaiId]
        );

        return comentario || null;
    }

    async deletarComentario(usuarioId, comentarioId) {
        const { rows: [comentario] } = await this.conexao.query(
            `SELECT c.id_comentario, c.id_post,
                    EXISTS (
                        SELECT 1
                        FROM comentario resposta
                        WHERE resposta.id_comentario_pai = c.id_comentario
                    ) AS tem_respostas
             FROM comentario c
             WHERE c.id_comentario = $1 AND c.id_autor = $2
             FOR UPDATE OF c`,
            [comentarioId, usuarioId]
        );

        if (!comentario) return null;
        if (comentario.tem_respostas) {
            return { id: comentario.id_comentario, temRespostas: true };
        }

        const resultado = await this.conexao.query(
            `DELETE FROM comentario
             WHERE id_comentario = $1 AND id_autor = $2
             RETURNING id_comentario`,
            [comentarioId, usuarioId]
        );

        if (!resultado.rowCount) return null;
        return { id: comentario.id_comentario, temRespostas: false };
    }

    async recarregarFeed(usuarioId, ehAdministrador = false) {
        const { rows: [feed] } = await this.conexao.query(
            "SELECT id_feed FROM feed WHERE id_dono = $1 FOR UPDATE",
            [usuarioId]
        );

        if (!feed) return [];

        await this.conexao.query(
            "DELETE FROM feed_post WHERE id_feed = $1",
            [feed.id_feed]
        );

        if (ehAdministrador) {
            await this.conexao.query(
                `INSERT INTO feed_post (id_feed, id_post)
                 SELECT $1::integer, p.id_post
                 FROM post p`,
                [feed.id_feed]
            );
        } else {
            await this.conexao.query(
                `INSERT INTO feed_post (id_feed, id_post)
                 SELECT DISTINCT $1::integer, v.id_post
                 FROM usuario_plano_assinado a
                 JOIN post_plano v ON v.id_plano = a.id_plano
                 WHERE a.id_usuario = $2`,
                [feed.id_feed, usuarioId]
            );
        }

        const { rows } = await this.conexao.query(
            `SELECT p.id_post AS id, p.titulo, p.texto, p.imagem, p.curtidas,
                    EXISTS (
                        SELECT 1 FROM usuario_post_curtido c
                        WHERE c.id_post = p.id_post AND c.id_usuario = $2
                    ) AS curtido,
                    json_build_object('id', u.id_usuario, 'nome', u.nome) AS autor
             FROM feed_post f
             JOIN post p ON p.id_post = f.id_post
             JOIN usuario u ON u.id_usuario = p.id_autor
             WHERE f.id_feed = $1
             ORDER BY random()`,
            [feed.id_feed, usuarioId]
        );

        return this.anexarComentarios(rows);
    }
}

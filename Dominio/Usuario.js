import Comentario from "./Comentario.js";

class Usuario {
    constructor(nome, email, senha) {
        this.nome = nome;
        this.email = email;
        this.senha = senha;
        this.tipo = 1;
    }

    podeDeletarPost(post) {
        return Boolean(post && post.autor === this);
    }

    deletarPost(post) {
        if (!post) {
            return;
        }
        // Remove o post da lista do usuário que criou o post
        if (post.autor && post.autor.posts) {
            post.autor.posts = post.autor.posts.filter(
                p => p !== post
            );
        }

        (post.PlanosDisp || []).forEach(plano => {
            plano.posts = plano.posts.filter(p => p !== post);
        });
        post.PlanosDisp = [];

    }

    deletarPlano(plano) {
        if (!plano) {
            return;
        }

        // Remove o plano da lista de planos criados pelo autor
        if (plano.autor && plano.autor.planosCriados) {
            plano.autor.planosCriados =
                plano.autor.planosCriados.filter(
                    p => p !== plano
                );
        }

        // Remove o plano dos posts que ele disponibilizava
        if (plano.posts) {
            plano.posts.forEach(post => {
                post.PlanosDisp = (post.PlanosDisp || []).filter(
                    p => p !== plano
                );
            });
        }
        plano.posts = [];

        // Remove o plano de todos os clientes que assinaram
        if (plano.assinantes) {
            plano.assinantes.forEach(cliente => {
                if (cliente.planosAssinados) {
                    cliente.planosAssinados =
                        cliente.planosAssinados.filter(
                            p => p !== plano
                        );
                }
                if (cliente.feed?.recarregaFeed) {
                    cliente.feed.recarregaFeed();
                }
            });
        }

        // Limpa a lista de assinantes do plano
        plano.assinantes = [];
    }

    desassinarPlano(plano) {
        if (!plano || !this.planosAssinados?.includes(plano)) {
            return false;
        }

        this.planosAssinados = this.planosAssinados.filter(
            p => p !== plano
        );
        plano.assinantes = (plano.assinantes || []).filter(
            cliente => cliente !== this
        );
        this.feed?.recarregaFeed?.();
        return true;
    }

    curtirPost(post) {
        if (!post) {
            return false;
        }

        return post.curtir(this);
    }

    descurtirPost(post) {
        if (!post) {
            return false;
        }

        return post.descurtir(this);
    }

    comentarPost(post, conteudo, comentarioPai = null) {
        const texto = typeof conteudo === "string" ? conteudo.trim() : "";
        if (
            !post ||
            !texto ||
            !post.podeSerVistoPor(this) ||
            (comentarioPai && !post.contemComentario(comentarioPai))
        ) {
            return null;
        }

        const comentario = new Comentario(this, texto, post, comentarioPai);
        if (!post.adicionarComentario(comentario, comentarioPai)) {
            return null;
        }

        return comentario;
    }

    deletarComentario(comentario) {
        if (!comentario || comentario.autor !== this || !comentario.post) {
            return false;
        }

        return comentario.post.removerComentario(comentario);
    }

}
export default  Usuario;
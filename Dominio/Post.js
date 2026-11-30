class Post {
    constructor(titulo, texto, autor, imagem = null) {
        this.titulo = titulo;
        this.texto = texto;
        this.autor = autor;
        this.imagem = imagem;
        this.PlanosDisp = [];
        this.curtidas = 0;
        this.usuariosQueCurtiram = new Set();
        this.comentarios = [];

        autor.adicionarPost(this);
    }

    podeSerVistoPor(usuario) {
        return Boolean(
            usuario &&
            (
                this.autor === usuario ||
                this.PlanosDisp.some(plano =>
                    (plano.assinantes || []).includes(usuario)
                )
            )
        );
    }

    contemComentario(comentario) {
        const procurar = comentarios => comentarios.some(item =>
            item === comentario || procurar(item.comentarios)
        );

        return procurar(this.comentarios);
    }

    adicionarComentario(comentario, comentarioPai = null) {
        if (
            !comentario ||
            comentario.post !== this ||
            comentario.comentarioPai !== comentarioPai
        ) {
            return false;
        }

        if (comentarioPai) {
            if (!this.contemComentario(comentarioPai)) {
                return false;
            }
            comentarioPai.comentarios.push(comentario);
        } else {
            this.comentarios.push(comentario);
        }
        return true;
    }

    removerComentario(comentario) {
        const removerDe = lista => {
            const indice = lista.indexOf(comentario);
            if (indice !== -1) {
                if (comentario.comentarios?.length) {
                    return false;
                }
                lista.splice(indice, 1);
                return true;
            }

            return lista.some(item => removerDe(item.comentarios));
        };

        return removerDe(this.comentarios);
    }

    curtir(usuario) {
        if (
            !usuario ||
            !this.podeSerVistoPor(usuario) ||
            this.usuariosQueCurtiram.has(usuario)
        ) {
            return false;
        }

        this.usuariosQueCurtiram.add(usuario);
        this.curtidas += 1;
        return true;
    }

    descurtir(usuario) {
        if (!usuario || !this.usuariosQueCurtiram.has(usuario)) {
            return false;
        }

        this.usuariosQueCurtiram.delete(usuario);
        this.curtidas = Math.max(0, this.curtidas - 1);
        return true;
    }
}
export default  Post;
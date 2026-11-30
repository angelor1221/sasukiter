class Comentario {
    constructor(autor, conteudo, post = null, comentarioPai = null) {
        this.autor = autor;
        this.conteudo = conteudo;
        this.post = post;
        this.comentarioPai = comentarioPai;
        this.curtidas = 0;
        this.comentarios = [];
    }
}
export default  Comentario;
class MapeadorPost {
    constructor() {
        this.postsPorId = new Map();
        this.proximoId = 1;

    }

    inserir(post) {
        post.id = this.proximoId;
        this.proximoId += 1;

        this.postsPorId.set(post.id, post);
        return post;
    }

    buscar(id) {
        return this.postsPorId.get(id) ?? null;
    }

    remover(id) {
        this.postsPorId.delete(id);
    }
}

export default MapeadorPost;
class Plano {
    constructor(nome, descricao, preco, autor) {
        this.nome = nome;
        this.descricao = descricao;
        this.preco = preco;
        this.posts = [];
        this.assinantes = [];
        this.autor = autor;
    }

    trocaPreco(precoNovo) {
        this.preco = precoNovo;
    }   

    adicionaPost(post) {
        if (!post) {
            return;
        }

        if (!this.posts.includes(post)) {
            this.posts.push(post);
        }
        if (!post.PlanosDisp.includes(this)) {
            post.PlanosDisp.push(this);
        }
    }

    desvincularPost(post) {
        if (!post || !this.posts.includes(post)) {
            return false;
        }

        this.posts = this.posts.filter(p => p !== post);
        post.PlanosDisp = (post.PlanosDisp || []).filter(
            plano => plano !== this
        );
        return true;
    }
}

export default Plano;
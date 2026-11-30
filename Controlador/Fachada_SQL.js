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

    async DeletarPlano(plano) {
        if (!this.conta || !Number.isSafeInteger(plano?.id)) {
            this.erro = "Plano inválido.";
            return false;
        }

        if (!await this.requisitar(`/planos/${plano.id}`, "DELETE")) return false;
        return this.carregarDados();
    }

    criaPost(titulo, texto, imagem, planoId) {
        return this.gravar("/posts", { titulo, texto, imagem, planoId });
    }

    async DeletarPost(post) {
        if (!this.conta || !Number.isSafeInteger(post?.id)) {
            this.erro = "Publicação inválida.";
            return false;
        }

        if (!await this.requisitar(`/posts/${post.id}`, "DELETE")) return false;
        if (!await this.carregarDados()) return false;

        this.conta.feed.posts = this.conta.feed.posts.filter(
            item => item.id !== post.id
        );
        return true;
    }

    async CurtirPost(postId) {
        if (!this.conta || !Number.isSafeInteger(postId)) {
            this.erro = "Publicação inválida.";
            return false;
        }

        const resultado = await this.requisitar(
            `/posts/${postId}/curtida`,
            "POST"
        );
        if (!resultado) return false;

        const posts = [...this.conta.posts, ...this.conta.feed.posts];
        posts.forEach(post => {
            if (post.id === postId) {
                post.curtidas = resultado.curtidas;
                post.curtido = resultado.curtido;
            }
        });

        return true;
    }

    async DescurtirPost(postId) {
        if (!this.conta || !Number.isSafeInteger(postId)) {
            this.erro = "Publicação inválida.";
            return false;
        }

        const resultado = await this.requisitar(
            `/posts/${postId}/curtida`,
            "DELETE"
        );
        if (!resultado) return false;

        const posts = [...this.conta.posts, ...this.conta.feed.posts];
        posts.forEach(post => {
            if (post.id === postId) {
                post.curtidas = resultado.curtidas;
                post.curtido = resultado.curtido;
            }
        });

        return true;
    }

    async ComentarPost(postId, conteudo, comentarioPai = null) {
        const texto = typeof conteudo === "string" ? conteudo.trim() : "";
        const comentarioPaiId = comentarioPai?.id ?? null;
        if (
            !this.conta ||
            !Number.isSafeInteger(postId) ||
            !texto ||
            (comentarioPai && !Number.isSafeInteger(comentarioPaiId))
        ) {
            this.erro = "Publicação ou comentário inválidos.";
            return null;
        }

        const comentario = await this.requisitar(
            `/posts/${postId}/comentarios`,
            "POST",
            { conteudo: texto, comentarioPaiId }
        );
        if (!comentario) return null;

        const posts = [...this.conta.posts, ...this.conta.feed.posts];
        posts.forEach(post => {
            if (post.id === postId) {
                const adicionarResposta = comentarios => {
                    const pai = comentarios.find(
                        item => item.id === comentarioPaiId
                    );
                    if (pai) {
                        pai.comentarios = [...(pai.comentarios || []), comentario];
                        return true;
                    }

                    return comentarios.some(item =>
                        adicionarResposta(item.comentarios || [])
                    );
                };

                if (comentarioPaiId === null) {
                    post.comentarios = [...(post.comentarios || []), comentario];
                } else {
                    adicionarResposta(post.comentarios || []);
                }
            }
        });

        return comentario;
    }

    async DeletarComentario(comentario) {
        if (
            !this.conta ||
            !Number.isSafeInteger(comentario?.id) ||
            !Number.isSafeInteger(comentario?.postId)
        ) {
            this.erro = "Comentário inválido.";
            return false;
        }

        const resultado = await this.requisitar(
            `/comentarios/${comentario.id}`,
            "DELETE"
        );
        if (!resultado) return false;

        const posts = [...this.conta.posts, ...this.conta.feed.posts];
        posts.forEach(post => {
            if (post.id === comentario.postId) {
                const removerDaLista = comentarios => {
                    const indice = comentarios.findIndex(
                        item => item.id === comentario.id
                    );
                    if (indice !== -1) {
                        comentarios.splice(indice, 1);
                        return true;
                    }
                    return comentarios.some(item =>
                        removerDaLista(item.comentarios || [])
                    );
                };

                removerDaLista(post.comentarios || []);
            }
        });

        return true;
    }

    vincularPostAoPlano(planoId, postId) {
        return this.gravar(`/planos/${planoId}/posts/${postId}`);
    }

    async desvincularPostDoPlano(planoId, postId) {
        if (
            !Number.isSafeInteger(planoId) ||
            !Number.isSafeInteger(postId)
        ) {
            this.erro = "Plano ou publicação inválidos.";
            return false;
        }

        if (!await this.requisitar(
            `/planos/${planoId}/posts/${postId}`,
            "DELETE"
        )) {
            return false;
        }

        return this.carregarDados();
    }

    AssinarPlano(planoId) {
        return this.gravar(`/planos/${planoId}/assinatura`);
    }

    async DesassinarPlano(planoId) {
        if (!Number.isSafeInteger(planoId)) {
            this.erro = "Plano inválido.";
            return false;
        }

        if (!await this.requisitar(
            `/planos/${planoId}/assinatura`,
            "DELETE"
        )) {
            return false;
        }

        return this.carregarDados();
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

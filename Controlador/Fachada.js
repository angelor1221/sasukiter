import Usuario from "../Dominio/Usuario.js";
import Cliente from "../Dominio/Cliente.js";
import ADM from "../Dominio/ADM.js";
import Impulsionamento from "../Dominio/Impulsionamento.js";
import Feed from "../Dominio/Feed.js";
import Comentario from "../Dominio/Comentario.js";
import Post from "../Dominio/Post.js";
import Plano from "../Dominio/Plano.js";

import MapeadorUsuario from "../BD/Mapeador_Usuario.js";
import MapeadorPlano from "../BD/Mapeador_plano.js";
import MapeadorPost from "../BD/Mapeador_Post.js";
class Fachada {
    constructor(administradores = []) {
        this.mapeadorUsuario = new MapeadorUsuario();
        this.mapeadorPlano = new MapeadorPlano();
        this.mapeadorPost = new MapeadorPost();
        this.conta = null;
        this.adms = administradores;
    }

    get planos() {
        return this.mapeadorPlano.listar();
    }

    Login(email, senha) {
        const cliente =
            this.mapeadorUsuario.buscar(email) ||
            this.adms.find(adm => adm.email === email);

        if(!cliente || cliente.senha !== senha) {
            return null;
        }

        this.conta = cliente;
        return cliente;
    }

    criaPlano(nome, desc, preco) {
        if (!this.conta) return null;

        const plano = this.conta.criaPlano(nome, desc, preco);
        this.mapeadorPlano.inserir(plano);

        return plano;
    }

    criaPost(titulo, desc, imagem = null) {
        if (!this.conta) return null;

        const post = new Post(
            titulo,
            desc,
            this.conta,
            imagem // Passando a imagem para a classe Post
        );

        return this.mapeadorPost.inserir(post);
    }

    vincularPostAoPlano(planoId, postId) {
        const plano = this.mapeadorPlano.buscar(planoId);
        const post = this.mapeadorPost.buscar(postId);

        if(!this.conta || !plano || !post) {
            return false;
        }

        if (plano.autor.id !== this.conta.id || post.autor.id !== this.conta.id) {
        return false;
        }

        plano.adicionaPost(post);
        return true;
    }

    desvincularPostDoPlano(planoId, postId) {
        const plano = this.mapeadorPlano.buscar(planoId);
        const post = this.mapeadorPost.buscar(postId);

        if (
            !this.conta ||
            !plano ||
            !post ||
            plano.autor.id !== this.conta.id ||
            post.autor.id !== this.conta.id
        ) {
            return false;
        }

        return plano.desvincularPost(post);
    }

    impulsionar(impulsionamento) {
        if (!this.conta) return;

        this.conta.impulsionamento = impulsionamento;
    }

    removerImpulsionamento(impulsionamento) {
        if (
            this.conta &&
            this.conta.impulsionamento === impulsionamento
        ) {
            this.conta.impulsionamento  =  null;
        }
    }

    pesquisar(pesquisa) {
        const termo = pesquisa.toLowerCase();

        return this.planos.filter(plano => {
            // Verifica se o plano corresponde ao que foi digitado na busca
            const atendeTermo = 
                plano.nome.toLowerCase().includes(termo) ||
                plano.descricao.toLowerCase().includes(termo);

            // Garante que o plano NÃO pertence ao usuário logado no momento
            const naoEhDoProprioUsuario = this.conta ? plano.autor !== this.conta : true;

            // O plano só aparece se atender à busca E não for do próprio usuário
            return atendeTermo && naoEhDoProprioUsuario;
        });
    }

    Registrar(nome, email, senha) {
        if (
            typeof email === "string" &&
            email.toLowerCase() === "randola@randola"
        ) {
            return null;
        }

        const cliente = new Cliente(nome, email, senha);
        return this.mapeadorUsuario.inserir(cliente);
    }

    AssinarPlano(planoId) {
        const plano = this.mapeadorPlano.buscar(planoId);

        if (!this.conta || !plano) return false;

        if (!plano.assinantes.includes(this.conta)) {
            plano.assinantes.push(this.conta);
        }

        if (!this.conta.planosAssinados.includes(plano)) {
            this.conta.planosAssinados.push(plano);
        }

        return true;
    }

    DesassinarPlano(planoId) {
        const plano = this.mapeadorPlano.buscar(planoId);
        if (!this.conta || !plano) return false;

        return this.conta.desassinarPlano(plano);
    }

    CurtirPost(postId) {
        const post = this.mapeadorPost.buscar(postId);
        if (!this.conta || !post) return false;

        return this.conta.curtirPost(post);
    }

    DescurtirPost(postId) {
        const post = this.mapeadorPost.buscar(postId);
        if (!this.conta || !post) return false;

        return this.conta.descurtirPost(post);
    }

    ComentarPost(postId, conteudo, comentarioPai = null) {
        const post = this.mapeadorPost.buscar(postId);
        if (!this.conta || !post) return null;

        return this.conta.comentarPost(post, conteudo, comentarioPai);
    }

    DeletarComentario(comentario) {
        if (!this.conta) return false;
        return this.conta.deletarComentario(comentario);
    }

    DeletarPost(post) {
        if (!post || !this.conta || !this.conta.podeDeletarPost(post)) {
            return false;
        }

        this.conta.deletarPost(post);

        this.mapeadorPost.remover(post.id);

        // Remove o post dos planos que o disponibilizavam
        if (this.planos) {
            this.planos.forEach(plano => {
                if (plano.posts) {
                    plano.posts = plano.posts.filter(
                        p => p !== post
                    );
                }
            });
        }

        return true;
    }

    DeletarPlano(plano) {
        if (!plano || !this.conta || this.conta !== plano.autor) return false;

        this.conta.deletarPlano(plano);

        // Remove o plano da lista geral da Fachada
        this.mapeadorPlano.remover(plano.id);
        return true;
    }

    RecarregarFeed(feed) {
        if (!this.conta) return;

        if (this.conta instanceof ADM) {
            this.conta.feed.posts = [...this.mapeadorPost.postsPorId.values()];
            return;
        }

        this.conta.feed.recarregaFeed();
    }


    deletarCliente(cliente) {
        if (!cliente || this.conta !== cliente) {
            return;
        }

        this.mapeadorUsuario.remover(cliente.email);

        // Remove os planos criados pelo cliente
        if (cliente.planosCriados) {
            cliente.planosCriados.forEach(plano => {
                this.mapeadorPlano.remover(plano.id);
            });
        }


        // Remove o cliente dos assinantes dos planos
        if (this.planos) {
            this.planos.forEach(plano => {
                if (plano.assinantes) {
                    plano.assinantes =
                        plano.assinantes.filter(
                            c => c !== cliente
                        );
                }
            });
        }
    }
}
export default Fachada;
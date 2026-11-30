import VisaoPlanos from "./VisaoPlano.js";
import VisaoPosts from "./VisaoPosts.js";

class Interface {
  constructor(fachada) {
    this.fachada = fachada;
    this.visaoPlanos = new VisaoPlanos();

    this.telaAutenticacao =
      document.getElementById("tela-autenticacao");

    this.telaAplicacao =
      document.getElementById("tela-aplicacao");

    this.formLogin =
      document.getElementById("form-login");

    this.formCadastro =
      document.getElementById("form-cadastro");

    this.formPlano = 
      document.getElementById("form-plano");

    this.formPesquisa =
      document.getElementById("form-pesquisa");

    this.formPost = document.getElementById("form-post");
    this.VisaoPosts = new VisaoPosts();

    this.mensagem =
      document.getElementById("mensagem");

    this.botaoSair =
      document.getElementById("botao-sair");

    this.botaoRecarregar = 
      document.getElementById("botao-recarregar");

    this.botoesNavegacao = [
      ...document.querySelectorAll("[data-tela]")
    ];

    this.telas = [
      ...document.querySelectorAll(".workspace")
    ];
  }

  iniciar() {
    this.formCadastro.addEventListener("submit", (evento) => {
      evento.preventDefault();
      this.cadastrar();
    });

    this.formLogin.addEventListener("submit", (evento) => {
      evento.preventDefault();
      this.entrar();
    });

    this.botaoSair.addEventListener("click", () => {
      this.sair();
    });

    this.formPlano.addEventListener("submit", (evento) => {
      evento.preventDefault();
      this.criarPlano();
    });

    this.formPlano.querySelector("fieldset").disabled = false;
    this.formPesquisa.querySelector("input").disabled = false;
    this.formPesquisa.querySelector("button").disabled = false;

    this.formPesquisa.addEventListener("submit", (evento) => {
      evento.preventDefault();
      this.pesquisarPlanos();
    });

    this.botoesNavegacao.forEach((botao) => {
      botao.addEventListener("click", () => {
        this.navegar(botao.dataset.tela);
      });

      botao.disabled = false;
    });

    // Habilita somente os controles conectados nesta etapa.
    this.formLogin.querySelector("fieldset").disabled = false;
    this.formCadastro.querySelector("fieldset").disabled = false;
    this.botaoSair.disabled = false;

    this.formPost.addEventListener("submit", (evento) => {
      evento.preventDefault();
      this.criarPost();
    });
    
    this.formPost.querySelector("fieldset").disabled = false;

    this.botaoRecarregar.addEventListener("click", () => {
      this.atualizarFeed();
    });

    this.botaoRecarregar.disabled = false;
  }

  async criarPlano() {
    const dados = new FormData(this.formPlano);

    const nome = dados.get("nome").trim()
    const descricao = dados.get("descricao").trim()
    const preco = Number(dados.get("preco"));

    const plano = await this.fachada.criaPlano(nome, descricao, preco);
    
    if (!plano) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.formPlano.reset();
    this.atualizarPlanos();
    this.mostrarMensagem("Plano criado com sucesso!", "sucesso");
  }

  pesquisarPlanos() {
    if (!this.fachada.conta) return;

    const dados = new FormData(this.formPesquisa);
    const termo = dados.get("pesquisa").trim();

    const resultados = this.fachada.pesquisar(termo);

    this.visaoPlanos.exibirPlanos(
      "lista-planos",
      resultados,
      "Nenhum plano encontrado.",
      {
        planosAssinados: this.fachada.conta.planosAssinados,
        aoAssinar: (plano) => this.assinarPlano(plano)
      }
    );
  }

  atualizarPlanos() {
    if (!this.fachada.conta) return;

    this.visaoPlanos.exibirPlanos(
      "lista-meus-planos",
      this.fachada.conta.planosCriados,
      "Você ainda não criou nenhum plano.",
      {
        postsDisponiveis: this.fachada.conta.posts,
        aoAdicionarPost: async (plano, post) => {
          
          if (!(await this.fachada.vincularPostAoPlano(plano.id, post.id))) {
            this.mostrarMensagem(this.fachada.erro, "erro");
            return;
          }

          this.atualizarPlanos(); // Atualiza a tela para refletir a mudança
          this.mostrarMensagem("Post adicionado ao plano com sucesso!", "sucesso");
        },
        aoDesvincularPost: async (plano, post) => {
          if (!(await this.fachada.desvincularPostDoPlano(plano.id, post.id))) {
            this.mostrarMensagem(this.fachada.erro, "erro");
            return;
          }

          this.atualizarPlanos();
          this.mostrarMensagem("Post desvinculado do plano com sucesso!", "sucesso");
        },
        aoDeletarPlano: (plano) => this.deletarPlano(plano)
      }
    );

    this.VisaoPosts.exibirOpcoesPlanos(
      "plano-post",
      this.fachada.conta.planosCriados
    );

    this.pesquisarPlanos();
  }

  async deletarPlano(plano) {
    if (!window.confirm(
      `Excluir o plano "${plano.nome}"? Os posts continuarão publicados, mas deixarão de estar vinculados a este plano.`
    )) {
      return;
    }

    if (!(await this.fachada.DeletarPlano(plano))) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.atualizarPlanos();
    this.atualizarAssinaturas();
    this.mostrarMensagem("Plano excluído com sucesso!", "sucesso");
  }
  
  criarPost() {
    const dados = new FormData(this.formPost);

    const titulo = dados.get("titulo").trim();
    const texto = dados.get("texto").trim();
    const arquivoImagem = dados.get("imagem");

    // Se o usuário selecionou uma imagem, lemos o arquivo antes de criar o post
    if (arquivoImagem && arquivoImagem.size > 0) {
      const reader = new FileReader();
      
      reader.onload = (evento) => {
        const imagemBase64 = evento.target.result;
        this.salvarPostComImagem(titulo, texto, imagemBase64);
      };

      reader.readAsDataURL(arquivoImagem);
    } else {
      // Se não tem imagem, cria normalmente com null
      this.salvarPostComImagem(titulo, texto, null);
    }
  }

  // Método auxiliar para finalizar a criação e limpeza do form
  async salvarPostComImagem(titulo, texto, imagem) {
    const planoId = new FormData(this.formPost).get("plano");
    const post = await this.fachada.criaPost(titulo, texto, imagem, planoId || null);

    if (!post) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.formPost.reset();
    this.atualizarPosts();
    this.atualizarPlanos();

    this.mostrarMensagem(
      "Post publicado com sucesso!",
      "sucesso"
    );
  }

  atualizarPosts() {
    if (!this.fachada.conta) return;

    this.VisaoPosts.exibirPosts(
      "lista-meus-posts",
      this.fachada.conta.posts,
      "Você ainda não publicou nenhum post.",
      {
        usuario: this.fachada.conta,
        aoAlternarCurtida: (post) => this.alternarCurtida(post),
        aoComentar: (post, conteudo) => this.comentarPost(post, conteudo),
        aoResponder: (post, comentario, conteudo) =>
          this.comentarPost(post, conteudo, comentario),
        aoDeletarComentario: (post, comentario) =>
          this.deletarComentario(post, comentario),
        aoDeletar: (post) => this.deletarPost(post)
      }
    );
  }

  async deletarPost(post) {
    if (!window.confirm(`Deseja excluir a publicação "${post.titulo}"?`)) return;

    if (!(await this.fachada.DeletarPost(post))) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.atualizarPosts();
    this.atualizarPlanos();
    this.exibirFeed();
    this.mostrarMensagem("Publicação excluída com sucesso!", "sucesso");
  }

  async alternarCurtida(post) {
    const jaCurtiu =
      post.curtido === true ||
      Boolean(post.usuariosQueCurtiram?.has(this.fachada.conta));
    const sucesso = jaCurtiu
      ? await this.fachada.DescurtirPost(post.id)
      : await this.fachada.CurtirPost(post.id);

    if (!sucesso) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.atualizarPosts();
    this.exibirFeed();
    this.mostrarMensagem(
      jaCurtiu ? "Você descurtiu esta publicação." : "Você curtiu esta publicação!",
      "sucesso"
    );
  }

  async comentarPost(post, conteudo, comentarioPai = null) {
    const comentario = await this.fachada.ComentarPost(
      post.id,
      conteudo,
      comentarioPai
    );
    if (!comentario) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.atualizarPosts();
    this.exibirFeed();
    this.mostrarMensagem(
      comentarioPai ? "Resposta publicada!" : "Comentário publicado!",
      "sucesso"
    );
  }

  async deletarComentario(post, comentario) {
    if (!window.confirm("Deseja excluir seu comentário?")) return;

    if (!(await this.fachada.DeletarComentario(comentario))) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.atualizarPosts();
    this.exibirFeed();
    this.mostrarMensagem("Comentário excluído.", "sucesso");
  }

  async assinarPlano(plano) {
    if (!this.fachada.conta) return;

    if (!(await this.fachada.AssinarPlano(plano.id))) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.atualizarPlanos();
    this.atualizarAssinaturas();

    this.mostrarMensagem("Plano assinado com sucesso!.", "sucesso");
  }

  atualizarAssinaturas() {
    if (!this.fachada.conta) return;

    this.visaoPlanos.exibirPlanos("lista-assinaturas",
      this.fachada.conta.planosAssinados, 
      "Você ainda não assinou nenhum plano.",
      { aoDesassinar: (plano) => this.desassinarPlano(plano) }
    );
  }

  async desassinarPlano(plano) {
    if (!window.confirm(`Deseja parar de assinar o plano "${plano.nome}"?`)) {
      return;
    }

    if (!(await this.fachada.DesassinarPlano(plano.id))) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.atualizarAssinaturas();
    this.pesquisarPlanos();
    this.mostrarMensagem("Você parou de assinar o plano.", "sucesso");
  }

  async atualizarFeed() {
    if (!this.fachada.conta) return;

    if (!(await this.fachada.RecarregarFeed())) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.exibirFeed();
  }

  exibirFeed() {
    if (!this.fachada.conta) return;

    const ehAdministrador = Number(this.fachada.conta.tipo) === 2;
    const opcoes = {
      usuario: this.fachada.conta
    };

    if (ehAdministrador) {
      opcoes.aoDeletar = post => this.deletarPost(post);
    } else {
      opcoes.aoAlternarCurtida = post => this.alternarCurtida(post);
      opcoes.aoComentar = (post, conteudo) =>
        this.comentarPost(post, conteudo);
      opcoes.aoResponder = (post, comentario, conteudo) =>
        this.comentarPost(post, conteudo, comentario);
      opcoes.aoDeletarComentario = (post, comentario) =>
        this.deletarComentario(post, comentario);
    }

    this.VisaoPosts.exibirPosts(
      "lista-feed",
      this.fachada.conta.feed.posts,
      ehAdministrador
        ? "Nenhuma publicação foi criada ainda."
        : "Nenhuma publicação disponível nos planos que você assinou.",
      opcoes
    );
  }

  async cadastrar() {
    const dados = new FormData(this.formCadastro);

    const nome = dados.get("nome").trim();
    const email = dados.get("email").trim();
    const senha = dados.get("senha");

    const cliente = await this.fachada.Registrar(nome, email, senha);

    if (!cliente) {
      this.mostrarMensagem(this.fachada.erro, "erro");

      return;
    }

    this.formCadastro.reset();
    this.formLogin.reset();

    document.getElementById("email-login").value = email;
    document.getElementById("senha-login").focus();

    this.mostrarMensagem(
      "Conta criada! Entre com seu e-mail e senha.",
      "sucesso"
    );
  }

  async entrar() {
    const dados = new FormData(this.formLogin);

    const email = dados.get("email").trim();
    const senha = dados.get("senha");

    const cliente = await this.fachada.Login(email, senha);

    if (!cliente) {
      this.mostrarMensagem(this.fachada.erro, "erro");

      return;
    }

    this.formLogin.reset();

    this.telaAutenticacao.hidden = true;
    this.telaAplicacao.hidden = false;

    document.getElementById("nome-usuario").textContent =
    cliente.nome;

    this.mostrarMensagem("");
    this.atualizarPlanos();
    this.atualizarPosts();
    this.atualizarAssinaturas();
    this.navegar("explorar");
  }

  navegar(destino) {
    if (!this.fachada.conta) return;

    if (destino === "feed") {
      this.atualizarFeed();
    }

    this.telas.forEach((tela) => {
      tela.hidden = tela.id !== `tela-${destino}`;
    });

    this.botoesNavegacao.forEach((botao) => {
      const ativo = botao.dataset.tela === destino;

      botao.classList.toggle("active", ativo);

      if (ativo) {
        botao.setAttribute("aria-current", "page");
      } else {
        botao.removeAttribute("aria-current");
      }
    });

    const titulo = document
      .getElementById(`tela-${destino}`)
      .querySelector("h2");

    titulo.tabIndex = -1;
    titulo.focus();
  }

  async sair() {
    if (!(await this.fachada.Sair())) {
      this.mostrarMensagem(this.fachada.erro, "erro");
      return;
    }

    this.telaAplicacao.hidden = true;
    this.telaAutenticacao.hidden = false;

    document.getElementById("nome-usuario").textContent = "";

    document.querySelectorAll("form").forEach((form) => {
      form.reset();
    });

    this.mostrarMensagem("Você saiu da sua conta.");

    document.getElementById("email-login").focus();
  }

  mostrarMensagem(texto, tipo = "") {
    this.mensagem.textContent = texto;

    this.mensagem.classList.toggle(
      "is-error",
      tipo === "erro"
    );

    this.mensagem.classList.toggle(
      "is-success",
      tipo === "sucesso"
    );
  }
}

export default  Interface;
class VisaoPosts {
  exibirPosts(idLista, posts, textoVazio, opcoes = {}) {
    const lista = document.getElementById(idLista);

    lista.replaceChildren();

    if (posts.length === 0) {
      const mensagem = document.createElement("p");
      mensagem.className = "empty-state";
      mensagem.textContent = textoVazio;

      lista.append(mensagem);
      return;
    }

    posts.forEach((post) => {
      const cartao = document.createElement("article");
      cartao.className = "panel";

      const titulo = document.createElement("h3");
      titulo.textContent = post.titulo;

      const texto = document.createElement("p");
      texto.textContent = post.texto;

      cartao.append(titulo, texto);

      // Se o post tiver uma imagem salva, criamos a tag <img>
      if (post.imagem) {
        const imagemElemento = document.createElement("img");
        imagemElemento.src = post.imagem;
        imagemElemento.alt = post.titulo;
        imagemElemento.style.width = "100%";
        imagemElemento.style.maxHeight = "350px";
        imagemElemento.style.objectFit = "cover";
        imagemElemento.style.borderRadius = "8px";
        imagemElemento.style.marginTop = "10px";
        imagemElemento.style.marginBottom = "10px";
        
        cartao.append(imagemElemento);
      }

      const autor = document.createElement("p");
      autor.className = "muted";
      autor.textContent = `Por ${post.autor.nome}`;
      
      const curtidas = Number.isSafeInteger(post.curtidas) ? post.curtidas : 0;
      const contadorCurtidas = document.createElement("p");
      contadorCurtidas.className = "muted";
      contadorCurtidas.textContent =
        `${curtidas} ${curtidas === 1 ? "curtida" : "curtidas"}`;

      cartao.append(autor, contadorCurtidas);

      if (opcoes.aoComentar) {
        const secaoComentarios = document.createElement("section");
        const tituloComentarios = document.createElement("h4");
        tituloComentarios.textContent = "Comentários";
        secaoComentarios.append(tituloComentarios);

        const criarFormularioComentario = (comentarioPai = null) => {
          const formulario = document.createElement("form");
          formulario.hidden = Boolean(comentarioPai);

          const rotulo = document.createElement("label");
          rotulo.textContent = comentarioPai
            ? "Escreva uma resposta:"
            : "Escreva um comentário:";

          const campo = document.createElement("textarea");
          campo.rows = 2;
          campo.required = true;
          rotulo.append(campo);

          const botao = document.createElement("button");
          botao.type = "submit";
          botao.className = "button-secondary";
          botao.textContent = comentarioPai ? "Responder" : "Comentar";

          formulario.addEventListener("submit", evento => {
            evento.preventDefault();
            const conteudo = campo.value.trim();
            if (!conteudo) return;

            if (comentarioPai) {
              opcoes.aoResponder(post, comentarioPai, conteudo);
            } else {
              opcoes.aoComentar(post, conteudo);
            }
          });
          formulario.append(rotulo, botao);
          return formulario;
        };

        const renderizarComentario = comentario => {
          const item = document.createElement("li");
          item.textContent = `${comentario.autor.nome}: ${comentario.conteudo}`;

          if (opcoes.aoResponder) {
            const botaoResponder = document.createElement("button");
            botaoResponder.type = "button";
            botaoResponder.className = "button-secondary";
            botaoResponder.textContent = "Responder";
            botaoResponder.setAttribute(
              "aria-label",
              `Responder ao comentário de ${comentario.autor.nome}`
            );

            const formularioResposta =
              criarFormularioComentario(comentario);
            botaoResponder.addEventListener("click", () => {
              formularioResposta.hidden = !formularioResposta.hidden;
              if (!formularioResposta.hidden) {
                formularioResposta.querySelector("textarea").focus();
              }
            });
            item.append(botaoResponder, formularioResposta);
          }

          const comentarioDoUsuario =
            opcoes.usuario &&
            (
              comentario.autor === opcoes.usuario ||
              comentario.autor?.id === opcoes.usuario.id
            );
          if (
            comentarioDoUsuario &&
            opcoes.aoDeletarComentario &&
            !(comentario.comentarios || []).length
          ) {
            const botaoDeletarComentario = document.createElement("button");
            botaoDeletarComentario.type = "button";
            botaoDeletarComentario.className = "button-danger";
            botaoDeletarComentario.textContent = "Excluir";
            botaoDeletarComentario.setAttribute(
              "aria-label",
              "Excluir meu comentário"
            );
            botaoDeletarComentario.addEventListener("click", () => {
              opcoes.aoDeletarComentario(post, comentario);
            });
            item.append(botaoDeletarComentario);
          }

          if (comentario.comentarios?.length) {
            const respostas = document.createElement("ul");
            comentario.comentarios.forEach(resposta => {
              respostas.append(renderizarComentario(resposta));
            });
            item.append(respostas);
          }

          return item;
        };

        const comentarios = document.createElement("ul");
        (post.comentarios || []).forEach(comentario => {
          comentarios.append(renderizarComentario(comentario));
        });
        secaoComentarios.append(comentarios);

        secaoComentarios.append(criarFormularioComentario());
        cartao.append(secaoComentarios);
      }

      if (opcoes.aoAlternarCurtida) {
        const jaCurtiu =
          post.curtido === true ||
          Boolean(
            opcoes.usuario &&
            post.usuariosQueCurtiram?.has(opcoes.usuario)
          );
        const botaoCurtir = document.createElement("button");
        botaoCurtir.type = "button";
        botaoCurtir.className = "button-secondary";
        botaoCurtir.textContent = jaCurtiu ? "Descurtir" : "Curtir";
        botaoCurtir.setAttribute(
          "aria-label",
          `${jaCurtiu ? "Descurtir" : "Curtir"} publicação: ${post.titulo}`
        );
        botaoCurtir.addEventListener(
          "click",
          () => opcoes.aoAlternarCurtida(post)
        );

        cartao.append(botaoCurtir);
      }

      if (opcoes.aoDeletar) {
        const botaoDeletar = document.createElement("button");
        botaoDeletar.type = "button";
        botaoDeletar.className = "button-danger";
        botaoDeletar.textContent = "Excluir";
        botaoDeletar.setAttribute(
          "aria-label",
          `Excluir publicação: ${post.titulo}`
        );
        botaoDeletar.addEventListener("click", () => opcoes.aoDeletar(post));

        cartao.append(botaoDeletar);
      }

      lista.append(cartao);
    });
  }

  exibirOpcoesPlanos(idSelect, planos) {
    const seletor = document.getElementById(idSelect);

    seletor.replaceChildren();

    const semPlano = document.createElement("option");
    semPlano.value = "";
    semPlano.textContent = "Sem vincular a um plano";
    semPlano.defaultSelected = true;

    seletor.append(semPlano);

    planos.forEach((plano, indice) => {
      const opcao = document.createElement("option");
      opcao.value = String(plano.id);
      opcao.textContent = plano.nome;

      seletor.append(opcao);
    });
  }
}

export default VisaoPosts;

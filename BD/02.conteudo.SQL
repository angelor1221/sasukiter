CREATE TABLE plano (
    id_plano INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR NOT NULL,
    descricao TEXT NOT NULL,
    preco NUMERIC(12, 2) NOT NULL,
    id_autor INTEGER NOT NULL REFERENCES usuario(id_usuario)
);

CREATE TABLE post ( 
    id_post INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo VARCHAR NOT NULL,
    texto TEXT NOT NULL,
    imagem TEXT,
    curtidas INTEGER NOT NULL DEFAULT 0,
    id_autor INTEGER NOT NULL REFERENCES usuario(id_usuario)
);

CREATE TABLE comentario (
    id_comentario INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conteudo TEXT NOT NULL,
    curtidas INTEGER NOT NULL DEFAULT 0,
    id_autor INTEGER NOT NULL REFERENCES usuario(id_usuario),
    id_post INTEGER NOT NULL REFERENCES post(id_post) ON DELETE CASCADE,
    id_comentario_pai INTEGER REFERENCES comentario(id_comentario)
);

CREATE TABLE impulsionamento (
    id_impulsionamento  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    prioridade INTEGER NOT NULL
);

CREATE TABLE usuario (
    id_usuario INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR NOT NULL,
    email VARCHAR NOT NULL UNIQUE,
    senha VARCHAR NOT NULL,
    tipo INTEGER NOT NULL,
    id_impulsionamento INTEGER REFERENCES impulsionamento(id_impulsionamento)
);

CREATE TABLE feed (
    id_feed INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_dono INTEGER NOT NULL UNIQUE REFERENCES usuario(id_usuario)
);

CREATE TABLE IF NOT EXISTS usuario_post_curtido (
    id_usuario INTEGER NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    id_post INTEGER NOT NULL REFERENCES post(id_post) ON DELETE CASCADE,
    PRIMARY KEY (id_usuario, id_post)
);

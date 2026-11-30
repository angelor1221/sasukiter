CREATE TABLE post_plano (
    id_post INTEGER REFERENCES post(id_post) ON DELETE CASCADE,
    id_plano INTEGER REFERENCES plano(id_plano) ON DELETE CASCADE,
    PRIMARY KEY (id_post, id_plano)
);

CREATE TABLE usuario_plano_assinado (
    id_usuario INTEGER REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    id_plano INTEGER REFERENCES plano(id_plano) ON DELETE CASCADE,
    PRIMARY KEY (id_usuario, id_plano)
);

CREATE TABLE feed_post (
    id_feed INTEGER REFERENCES feed(id_feed) ON DELETE CASCADE,
    id_post INTEGER REFERENCES post(id_post) ON DELETE CASCADE,
    PRIMARY KEY (id_feed, id_post)
);
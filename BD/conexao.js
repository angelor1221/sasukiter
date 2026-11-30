import pg from "pg";

const { Client } = pg;

export async function conectar() {
    const conexao = new Client({
        host: "127.0.0.1",
        port: 5432,
        database: "minharede",
        user: "postgres",
        password: process.env.PGPASSWORD
    });
    await conexao.connect();
    return conexao;
}

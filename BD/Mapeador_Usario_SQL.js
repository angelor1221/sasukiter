export default class MapeadorUsuarioSQL {
    constructor(conexao) {
        this.conexao = conexao;
    }

    async buscar(email) {
        const resultado = await this.conexao.query(
            `SELECT id_usuario, nome, email, senha, tipo
             FROM usuario
             WHERE email = $1`,
            [email]
        );

        return resultado.rows[0] ?? null;
    }

    async inserir(nome, email, senhaHash) {
        const resultado = await this.conexao.query(
            `INSERT INTO usuario (nome, email, senha, tipo)
             VALUES ($1, $2, $3, 1)
             ON CONFLICT (email) DO NOTHING
             RETURNING id_usuario, nome, email, tipo`,
            [nome, email, senhaHash]
        );

        return resultado.rows[0] ?? null;
    }

    async inserirAdministrador(nome, email, senhaHash) {
        const resultado = await this.conexao.query(
            `INSERT INTO usuario (nome, email, senha, tipo)
             VALUES ($1, $2, $3, 2)
             ON CONFLICT (email) DO NOTHING
             RETURNING id_usuario, nome, email, tipo`,
            [nome, email, senhaHash]
        );

        return resultado.rows[0] ?? null;
    }
}
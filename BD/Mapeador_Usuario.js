class MapeadorUsuario {
    constructor()  {
        this.usuariosPorEmail = new Map();
        this.proximoId = 1;
    }

    inserir(cliente) {
        if (this.usuariosPorEmail.has(cliente.email)) {
            return null;
        }
        
        cliente.id = this.proximoId
        this.proximoId += 1;

        this.usuariosPorEmail.set(cliente.email, cliente);
        return cliente;
    }

    buscar(email) {
        return this.usuariosPorEmail.get(email) ?? null;
    }

    remover(email) {
        this.usuariosPorEmail.delete(email)
    }
}

export default MapeadorUsuario;
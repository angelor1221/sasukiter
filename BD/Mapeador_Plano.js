class MapeadorPlano {
    constructor() {
        this.planoPorId = new Map();
        this.proximoId = 1;
    }

    inserir(plano) {
        plano.id = this.proximoId;
        this.proximoId += 1;

        this.planoPorId.set(plano.id, plano);
        return plano;
    }

    buscar(id) {
        return this.planoPorId.get(id) ?? null;
    }

    listar() {
        return [...this.planoPorId.values()];
    }

    remover(id) {
        this.planoPorId.delete(id);
    }
}


export default MapeadorPlano;
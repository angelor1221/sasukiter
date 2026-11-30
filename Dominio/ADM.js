import Cliente from "./Cliente.js";

class ADM extends Cliente {
    constructor(nome, email, senha) {
        super(nome, email, senha);
        this.tipo = 2;
    }

    podeDeletarPost(post) {
        return Boolean(post);
    }
}
export default ADM;
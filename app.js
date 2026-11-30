import FachadaSQL from "./Controlador/Fachada_SQL.js";
import Interface from "./Visao/Interface.js";

const interfaceUsuario = new Interface(new FachadaSQL());
interfaceUsuario.iniciar();

import type { Catalog } from "../../catalog.ts";
import type en from "../en/connect.ts";

export default {
    title: "Conectar um app ao AnalyticsTrend",
    wantsAccess: "<strong>{app}</strong> quer se conectar à sua conta do AnalyticsTrend.",
    sendsBackTo: "Seja qual for a sua escolha, ele leva você de volta a <strong>{host}</strong>.",
    localWarning:
        "Este app roda no seu próprio computador, onde qualquer programa pode usar qualquer nome. Permita-o só se você acabou de iniciá-lo.",
    account: "Conta",
    access: "Acesso",
    accessRead: "Ler relatórios",
    accessManage: "Ler relatórios, criar projetos, e criar e alterar metas e funis",
    staysConnected: "Fica conectado por",
    allow: "Permitir",
    cancel: "Cancelar",
    notAllowed: "Nenhuma das suas contas permite que você conecte apps ainda.",
    invalidTitle: "Não é possível fazer esta conexão",
    appRequestRefused: "Não foi possível aceitar o pedido do app.",
    backTo: "Voltar para {host}",
} satisfies Catalog<typeof en>;

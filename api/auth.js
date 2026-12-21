import memberLogin from "../server/auth/member-login.js";
import resolveIdentifier from "../server/auth/resolve-identifier.js";
import createBureauUser from "../server/auth/create-bureau-user.js";
import reactivateBureauUser from "../server/auth/reactivate-bureau-user.js";
import { applyOriginHeaders } from "../server/origin-policy.js";
export const config={maxDuration:20};
const handlers={"member-login":memberLogin,"resolve-identifier":resolveIdentifier,"create-bureau-user":createBureauUser,"reactivate-bureau-user":reactivateBureauUser};
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store, max-age=0");
 const action=String(req.query?.action||new URL(req.url||"/","http://localhost").searchParams.get("action")||"");
 if(action==="bootstrap-admin")return res.status(410).json({error:"Utilisez la page d’initialisation sécurisée du super administrateur."});
 if(!applyOriginHeaders(req,res))return res.status(403).json({error:"Origine non autorisée pour ce service."});
 const route=handlers[action];if(!route)return res.status(404).json({error:"Route d’authentification introuvable."});
 if(req.method==="OPTIONS")return res.status(204).end();
 return route(req,res);
}

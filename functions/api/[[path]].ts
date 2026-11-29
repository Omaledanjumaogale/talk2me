import { handleApi, type Env } from "../_lib/server";

export const onRequest: PagesFunction<Env> = ({ request, env }) => handleApi(request, env);

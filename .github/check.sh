cp docs/config.js /tmp/c.mjs
read U K < <(node -e 'import("/tmp/c.mjs").then(c=>console.log(c.QDRANT_URL,c.QDRANT_READ_ONLY_KEY))')
P=/collections/quotes/points/query; O='Origin: https://satyakumaritekela.github.io'
B=$(node -e 'console.log(JSON.stringify({query:Array(384).fill(0.05),limit:1}))')
t(){ n=$1; shift; echo "RESULT $n | $(curl -sS -m 15 -i -H "$O" "$@" 2>&1 | tr -d '\r' | grep -iE '^HTTP|allow-origin|server:|error|result' | tr '\n' ' ' | cut -c1-260)"; }
pf=(-X OPTIONS -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: api-key,content-type')
t preflight-443 "${pf[@]}" $U$P
t preflight-6333 "${pf[@]}" $U:6333$P
t post-key-6333 -H "api-key: $K" -H 'content-type: application/json' -d "$B" $U:6333$P
t simple-param-443 -H 'content-type: text/plain' -d "$B" "$U$P?api-key=$K"
t simple-param-6333 -H 'content-type: text/plain' -d "$B" "$U:6333$P?api-key=$K"
t get-param "$U/collections?api-key=$K"
t preflight-param "${pf[@]}" "$U$P?api-key=$K"

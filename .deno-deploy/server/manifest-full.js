export const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	appDir: "_app",
	appPath: "_app",
	assets: new Set(["robots.txt"]),
	mimeTypes: {".txt":"text/plain"},
	_: {
		client: {start:"_app/immutable/entry/start.Dh2O0Ute.js",app:"_app/immutable/entry/app.BNorxFLO.js",imports:["_app/immutable/entry/start.Dh2O0Ute.js","_app/immutable/chunks/DrPNLlQt.js","_app/immutable/chunks/DxSVPAhx.js","_app/immutable/chunks/BQFRwK3r.js","_app/immutable/entry/app.BNorxFLO.js","_app/immutable/chunks/DxSVPAhx.js","_app/immutable/chunks/Dg_L-y5g.js","_app/immutable/chunks/Dc_plzVP.js","_app/immutable/chunks/BQFRwK3r.js","_app/immutable/chunks/D7A_SVC1.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
		nodes: [
			__memo(() => import('./nodes/0.js')),
			__memo(() => import('./nodes/1.js')),
			__memo(() => import('./nodes/2.js'))
		],
		remotes: {
			
		},
		routes: [
			{
				id: "/",
				pattern: /^\/$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 2 },
				endpoint: null
			},
			{
				id: "/api/analyze",
				pattern: /^\/api\/analyze\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./entries/endpoints/api/analyze/_server.ts.js'))
			},
			{
				id: "/api/continue",
				pattern: /^\/api\/continue\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./entries/endpoints/api/continue/_server.ts.js'))
			},
			{
				id: "/api/dialog",
				pattern: /^\/api\/dialog\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./entries/endpoints/api/dialog/_server.ts.js'))
			},
			{
				id: "/api/enhance",
				pattern: /^\/api\/enhance\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./entries/endpoints/api/enhance/_server.ts.js'))
			},
			{
				id: "/api/split",
				pattern: /^\/api\/split\/?$/,
				params: [],
				page: null,
				endpoint: __memo(() => import('./entries/endpoints/api/split/_server.ts.js'))
			}
		],
		prerendered_routes: new Set([]),
		matchers: async () => {
			
			return {  };
		},
		server_assets: {}
	}
}
})();

/* Genera css/tailwind.css. Desde la raíz:
   npx tailwindcss@3.4.17 -c herramientas/tailwind.config.js -o css/tailwind.css --minify */
module.exports={
  content:['./index.html','./js/**/*.js','./nube/**/*.js','./inteligencia/**/*.js'],
  theme:{screens:{sm:'1px',md:'1px',lg:'1px',xl:'1280px','2xl':'1536px'}},
  plugins:[]
};

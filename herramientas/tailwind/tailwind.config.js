// Configuración para compilar web/vendor/tailwind.css. Ver README, "Estilos".
const path = require('path');
const web = path.join(__dirname, '..', '..', 'web');

module.exports = {
    content: [path.join(web, 'index.html'), path.join(web, 'js', '*.js')]
};

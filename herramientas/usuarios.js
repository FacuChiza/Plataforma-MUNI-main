#!/usr/bin/env node
/**
 * ============================================================================
 * USUARIOS DEL VISOR
 * ----------------------------------------------------------------------------
 * Administra quién puede entrar al visor. Los usuarios quedan en
 * servidor/usuarios.json (no se versiona). Los cambios valen en el acto, sin
 * reiniciar el servicio.
 *
 *   node herramientas/usuarios.js alta <nombre>     crea un usuario (pide la contraseña)
 *   node herramientas/usuarios.js clave <nombre>    le cambia la contraseña
 *   node herramientas/usuarios.js baja <nombre>     lo elimina y corta su sesión
 *   node herramientas/usuarios.js listar            muestra los usuarios cargados
 *
 * La contraseña se escribe sin que se vea en pantalla, dos veces, y tiene que
 * tener al menos 10 caracteres.
 * ============================================================================
 */

const path = require('path');
const auth = require(path.join(__dirname, '..', 'servidor', 'auth.js'));

function pedirOculto(pregunta) {
    return new Promise((resolve, reject) => {
        const entrada = process.stdin;
        if (!entrada.isTTY) {
            reject(new Error('Hay que ejecutarlo en una consola, para escribir la contraseña.'));
            return;
        }
        process.stdout.write(pregunta);
        let valor = '';
        entrada.setRawMode(true);
        entrada.resume();
        entrada.setEncoding('utf8');
        const alTeclear = (tecla) => {
            for (const c of tecla) {
                if (c === '\r' || c === '\n') {
                    entrada.setRawMode(false);
                    entrada.pause();
                    entrada.removeListener('data', alTeclear);
                    process.stdout.write('\n');
                    resolve(valor);
                    return;
                }
                if (c === '\u0003') { // Ctrl+C
                    entrada.setRawMode(false);
                    process.stdout.write('\n');
                    process.exit(1);
                }
                if (c === '\u0008' || c === '\u007f') valor = valor.slice(0, -1);
                else if (c >= ' ') valor += c;
            }
        };
        entrada.on('data', alTeclear);
    });
}

async function pedirClaveNueva() {
    const clave = await pedirOculto('Contraseña: ');
    if (clave.length < auth.LARGO_MINIMO_CLAVE) {
        throw new Error(`La contraseña tiene que tener al menos ${auth.LARGO_MINIMO_CLAVE} caracteres.`);
    }
    const repetida = await pedirOculto('Repetir contraseña: ');
    if (clave !== repetida) throw new Error('Las contraseñas no coinciden.');
    return clave;
}

function validarNombre(nombre) {
    if (!/^[a-z0-9._-]{3,64}$/.test(nombre)) {
        throw new Error('El nombre de usuario va en minúsculas, de 3 a 64 caracteres: letras, números, punto, guion o guion bajo.');
    }
}

async function main() {
    const [accion, nombreCrudo] = process.argv.slice(2);
    const nombre = auth.normalizarNombre(nombreCrudo);
    const datos = auth.leerUsuarios();

    switch (accion) {
        case 'alta': {
            validarNombre(nombre);
            if (datos.usuarios[nombre]) throw new Error(`El usuario "${nombre}" ya existe. Para cambiarle la contraseña: clave ${nombre}`);
            const { sal, hash } = auth.hashearClave(await pedirClaveNueva());
            datos.usuarios[nombre] = { sal, hash, creado: new Date().toISOString() };
            auth.guardarUsuarios(datos);
            console.log(`Usuario "${nombre}" creado.`);
            break;
        }
        case 'clave': {
            if (!datos.usuarios[nombre]) throw new Error(`No existe el usuario "${nombre}".`);
            const { sal, hash } = auth.hashearClave(await pedirClaveNueva());
            Object.assign(datos.usuarios[nombre], { sal, hash, claveCambiada: new Date().toISOString() });
            auth.guardarUsuarios(datos);
            console.log(`Contraseña de "${nombre}" actualizada.`);
            break;
        }
        case 'baja': {
            if (!datos.usuarios[nombre]) throw new Error(`No existe el usuario "${nombre}".`);
            delete datos.usuarios[nombre];
            auth.guardarUsuarios(datos);
            console.log(`Usuario "${nombre}" eliminado. Si tenía una sesión abierta, deja de valer en su próxima consulta.`);
            break;
        }
        case 'listar': {
            const nombres = Object.keys(datos.usuarios).sort();
            if (nombres.length === 0) console.log('No hay usuarios cargados.');
            for (const n of nombres) console.log(`${n}\t(creado ${String(datos.usuarios[n].creado || '').slice(0, 10)})`);
            break;
        }
        default:
            console.log('Uso:');
            console.log('  node herramientas/usuarios.js alta <nombre>');
            console.log('  node herramientas/usuarios.js clave <nombre>');
            console.log('  node herramientas/usuarios.js baja <nombre>');
            console.log('  node herramientas/usuarios.js listar');
            process.exitCode = accion ? 1 : 0;
    }
}

main().catch((err) => {
    console.error('Error:', err.message);
    process.exit(1);
});

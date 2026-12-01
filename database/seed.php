<?php
declare(strict_types=1);

/**
 * Crea los usuarios de demostración con contraseñas cifradas.
 * Uso: php database/seed.php  (después de aplicar schema.sql y seeds.sql)
 * Contraseña de prueba para todos: Changos123!
 */

require_once __DIR__ . '/../src/config/env.php';
require_once __DIR__ . '/../src/config/database.php';

$pdo = db();

$usuarios = [
    ['administrador', 'Administrador Changos', 'admin@changosgames.local', 4],
    ['gerente', 'Encargado Changos', 'gerente@changosgames.local', 3],
    ['empleado', 'Empleado Changos', 'empleado@changosgames.local', 2],
    ['cliente', 'Cliente Changos', 'cliente@changosgames.local', 1],
];

$hash = password_hash('Changos123!', PASSWORD_DEFAULT);
$sql = 'INSERT INTO usuarios (id_rol, nombre, correo, usuario, password_hash)
        SELECT :rol, :nombre, :correo, :usuario, :hash
        WHERE NOT EXISTS (SELECT 1 FROM usuarios WHERE usuario = :usuario2)';
$stmt = $pdo->prepare($sql);

foreach ($usuarios as $u) {
    $stmt->execute([
        ':rol' => $u[3],
        ':nombre' => $u[1],
        ':correo' => $u[2],
        ':usuario' => $u[0],
        ':hash' => $hash,
        ':usuario2' => $u[0],
    ]);
    echo "Usuario listo: {$u[0]}\n";
}

// Gustos del cliente demo: se capturan como si acabara de crear su cuenta.
$preferencias = ['plataformas', '2d', 'aventura', 'puzzle'];
$stmtPref = $pdo->prepare(
    'INSERT IGNORE INTO usuario_etiquetas (id_usuario, id_etiqueta)
     SELECT u.id_usuario, e.id_etiqueta
     FROM usuarios u CROSS JOIN etiquetas e
     WHERE u.usuario = :usuario AND e.clave = :clave'
);
foreach ($preferencias as $clave) {
    $stmtPref->execute([':usuario' => 'cliente', ':clave' => $clave]);
}
$pdo->prepare(
    'UPDATE usuarios SET preferencias_definidas = 1
     WHERE usuario = :usuario
       AND EXISTS (SELECT 1 FROM usuario_etiquetas ue WHERE ue.id_usuario = usuarios.id_usuario)'
)->execute([':usuario' => 'cliente']);

echo "Gustos de ejemplo asignados al usuario cliente.\n";
echo "Contraseña de prueba: Changos123!\n";

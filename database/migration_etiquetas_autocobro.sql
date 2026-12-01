-- Migración idempotente para una base changosgames ya instalada.
-- Añade: enumeración Etiqueta, gustos del cliente (solo al crear cuenta) y canal de venta.
-- Uso: mysql -u root -p < database/migration_etiquetas_autocobro.sql

USE changosgames;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS etiquetas (
  id_etiqueta TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  clave ENUM(
    'plataformas','2d','3d','primera_persona','tercera_persona',
    'carreras','deportes','arcade','aventura','rol',
    'puzzle','estrategia','terror','fantasia','indie',
    'multijugador','cooperativo'
  ) NOT NULL,
  nombre VARCHAR(40) NOT NULL,
  PRIMARY KEY (id_etiqueta),
  UNIQUE KEY uq_etiquetas_clave (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS producto_etiquetas (
  id_producto INT UNSIGNED NOT NULL,
  id_etiqueta TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (id_producto, id_etiqueta),
  KEY idx_producto_etiquetas_etiqueta (id_etiqueta),
  CONSTRAINT fk_producto_etiquetas_producto FOREIGN KEY (id_producto) REFERENCES productos (id_producto) ON DELETE CASCADE,
  CONSTRAINT fk_producto_etiquetas_etiqueta FOREIGN KEY (id_etiqueta) REFERENCES etiquetas (id_etiqueta) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuario_etiquetas (
  id_usuario INT UNSIGNED NOT NULL,
  id_etiqueta TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (id_usuario, id_etiqueta),
  KEY idx_usuario_etiquetas_etiqueta (id_etiqueta),
  CONSTRAINT fk_usuario_etiquetas_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_usuario_etiquetas_etiqueta FOREIGN KEY (id_etiqueta) REFERENCES etiquetas (id_etiqueta) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ALTER ... ADD COLUMN IF NOT EXISTS no existe en MySQL 8; se comprueba con information_schema.
SET @sql = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE usuarios ADD COLUMN preferencias_definidas TINYINT(1) NOT NULL DEFAULT 0 AFTER activo',
    'SELECT 1')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'changosgames' AND TABLE_NAME = 'usuarios' AND COLUMN_NAME = 'preferencias_definidas'
);
PREPARE sentencia FROM @sql; EXECUTE sentencia; DEALLOCATE PREPARE sentencia;

SET @sql = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE ventas ADD COLUMN canal ENUM(''mostrador'',''autocobro'') NOT NULL DEFAULT ''mostrador'' AFTER metodo_de_pago',
    'SELECT 1')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'changosgames' AND TABLE_NAME = 'ventas' AND COLUMN_NAME = 'canal'
);
PREPARE sentencia FROM @sql; EXECUTE sentencia; DEALLOCATE PREPARE sentencia;

INSERT IGNORE INTO etiquetas (id_etiqueta, clave, nombre) VALUES
  (1, 'plataformas', 'Plataformas'),
  (2, '2d', '2D'),
  (3, '3d', '3D'),
  (4, 'primera_persona', 'Primera persona'),
  (5, 'tercera_persona', 'Tercera persona'),
  (6, 'carreras', 'Carreras'),
  (7, 'deportes', 'Deportes'),
  (8, 'arcade', 'Arcade'),
  (9, 'aventura', 'Aventura'),
  (10, 'rol', 'Rol'),
  (11, 'puzzle', 'Puzzle'),
  (12, 'estrategia', 'Estrategia'),
  (13, 'terror', 'Terror'),
  (14, 'fantasia', 'Fantasía'),
  (15, 'indie', 'Indie'),
  (16, 'multijugador', 'Multijugador'),
  (17, 'cooperativo', 'Cooperativo');

INSERT IGNORE INTO producto_etiquetas (id_producto, id_etiqueta)
SELECT 1, id_etiqueta FROM etiquetas WHERE clave IN ('carreras','3d','multijugador')
UNION ALL SELECT 2, id_etiqueta FROM etiquetas WHERE clave IN ('plataformas','2d','fantasia')
UNION ALL SELECT 3, id_etiqueta FROM etiquetas WHERE clave IN ('deportes','3d','multijugador')
UNION ALL SELECT 4, id_etiqueta FROM etiquetas WHERE clave IN ('aventura','3d','puzzle')
UNION ALL SELECT 5, id_etiqueta FROM etiquetas WHERE clave IN ('arcade','2d','multijugador')
UNION ALL SELECT 6, id_etiqueta FROM etiquetas WHERE clave IN ('rol','fantasia','3d','cooperativo');

-- El cliente de demostración ya tiene gustos "de nacimiento" para probar recomendaciones.
INSERT IGNORE INTO usuario_etiquetas (id_usuario, id_etiqueta)
SELECT u.id_usuario, e.id_etiqueta
FROM usuarios u CROSS JOIN etiquetas e
WHERE u.usuario = 'cliente' AND e.clave IN ('plataformas','2d','aventura','puzzle');

UPDATE usuarios u
SET u.preferencias_definidas = 1
WHERE u.usuario = 'cliente'
  AND EXISTS (SELECT 1 FROM usuario_etiquetas ue WHERE ue.id_usuario = u.id_usuario);

<?php
declare(strict_types=1);

/** Enumeración Etiqueta del diagrama de clases y recomendaciones por gustos. */
final class Etiqueta
{
    /** Claves admitidas; deben coincidir con el ENUM de database/schema.sql. */
    public const CLAVES = [
        'plataformas', '2d', '3d', 'primera_persona', 'tercera_persona',
        'carreras', 'deportes', 'arcade', 'aventura', 'rol',
        'puzzle', 'estrategia', 'terror', 'fantasia', 'indie',
        'multijugador', 'cooperativo',
    ];

    public function __construct(private PDO $pdo)
    {
    }

    public function listar(): array
    {
        $orden = implode(', ', array_map(fn(string $clave): string => $this->pdo->quote($clave), self::CLAVES));
        return $this->pdo->query(
            "SELECT id_etiqueta, clave, nombre FROM etiquetas ORDER BY FIELD(clave, {$orden}), nombre"
        )->fetchAll();
    }

    /** Filtra y deduplica las claves recibidas contra la enumeración. */
    public function validar(array $claves, int $maximo = 6): array
    {
        $limpias = [];
        foreach ($claves as $clave) {
            $clave = trim((string) $clave);
            if (in_array($clave, self::CLAVES, true) && !in_array($clave, $limpias, true)) {
                $limpias[] = $clave;
                if (count($limpias) >= $maximo) break;
            }
        }
        return $limpias;
    }

    /** Solo se permite llamar esto durante el alta de la cuenta. */
    public function guardarPreferencias(int $idUsuario, array $claves): void
    {
        $claves = $this->validar($claves);
        if ($claves === []) {
            throw new RuntimeException('Selecciona al menos una etiqueta de gustos.');
        }

        $stmt = $this->pdo->prepare('SELECT preferencias_definidas FROM usuarios WHERE id_usuario = :id');
        $stmt->execute([':id' => $idUsuario]);
        if ((int) $stmt->fetchColumn() === 1) {
            throw new RuntimeException('Los gustos solo se pueden registrar al crear la cuenta.');
        }

        $propia = !$this->pdo->inTransaction();
        if ($propia) {
            $this->pdo->beginTransaction();
        }
        try {
            $this->pdo->prepare('DELETE FROM usuario_etiquetas WHERE id_usuario = :id')->execute([':id' => $idUsuario]);
            $insertar = $this->pdo->prepare(
                'INSERT INTO usuario_etiquetas (id_usuario, id_etiqueta)
                 SELECT :usuario, id_etiqueta FROM etiquetas WHERE clave = :clave'
            );
            foreach ($claves as $clave) {
                $insertar->execute([':usuario' => $idUsuario, ':clave' => $clave]);
            }
            $this->pdo->prepare('UPDATE usuarios SET preferencias_definidas = 1 WHERE id_usuario = :id')
                ->execute([':id' => $idUsuario]);
            if ($propia) {
                $this->pdo->commit();
            }
        } catch (Throwable $e) {
            if ($propia) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }

    public function preferencias(int $idUsuario): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT e.clave, e.nombre FROM usuario_etiquetas ue
             JOIN etiquetas e ON e.id_etiqueta = ue.id_etiqueta
             WHERE ue.id_usuario = :id ORDER BY e.nombre'
        );
        $stmt->execute([':id' => $idUsuario]);
        return $stmt->fetchAll();
    }

    /** Productos que coinciden con los gustos del cliente, ordenados por coincidencias. */
    public function recomendados(int $idUsuario, int $limite = 6): array
    {
        $sql = 'SELECT p.id_producto, p.nombre, p.catalogo, p.categoria, p.precio,
                       COALESCE(i.cantidad_de_productos, 0) AS cantidad_de_productos,
                       (SELECT COUNT(*)
                          FROM producto_etiquetas pe
                          JOIN usuario_etiquetas ue ON ue.id_etiqueta = pe.id_etiqueta
                         WHERE pe.id_producto = p.id_producto AND ue.id_usuario = :usuario2) AS coincidencias
                FROM productos p
                LEFT JOIN inventario i ON i.id_producto = p.id_producto
                WHERE p.activo = 1 AND COALESCE(i.cantidad_de_productos, 0) > 0
                  AND EXISTS (SELECT 1
                                FROM producto_etiquetas pe2
                                JOIN usuario_etiquetas ue2 ON ue2.id_etiqueta = pe2.id_etiqueta
                               WHERE pe2.id_producto = p.id_producto AND ue2.id_usuario = :usuario1)
                ORDER BY coincidencias DESC, p.nombre
                LIMIT :limite';
        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':usuario1', $idUsuario, PDO::PARAM_INT);
        $stmt->bindValue(':usuario2', $idUsuario, PDO::PARAM_INT);
        $stmt->bindValue(':limite', max(1, min(12, $limite)), PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

}

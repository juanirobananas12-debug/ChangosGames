<?php
declare(strict_types=1);

/** Catálogo de etiquetas y recomendaciones. No expone escritura: los gustos solo se capturan al crear la cuenta. */
final class EtiquetaController
{
    public function __construct(private PDO $pdo)
    {
    }

    public function handle(string $accion): void
    {
        $modelo = new Etiqueta($this->pdo);

        switch ($accion) {
            case 'listar':
                json_ok(['etiquetas' => $modelo->listar()]);
                break;

            case 'preferencias':
                $usuario = require_login();
                json_ok(['etiquetas' => $modelo->preferencias((int) $usuario['id'])]);
                break;

            case 'recomendados':
                $usuario = require_login();
                json_ok(['productos' => $modelo->recomendados((int) $usuario['id'])]);
                break;

            default:
                json_error('Acción no válida.', 400);
        }
    }
}

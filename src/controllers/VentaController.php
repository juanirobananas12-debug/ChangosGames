<?php
declare(strict_types=1);

/** Realizar venta con tarjeta/efectivo, consultar y cancelar ventas (RF-01, RF-06, RF-07). */
final class VentaController
{
    public function __construct(private PDO $pdo)
    {
    }

    public function handle(string $accion): void
    {
        $modelo = new Venta($this->pdo);

        switch ($accion) {
            case 'listar':
                $usuario = require_login();
                $idCliente = $usuario['rol'] === 'cliente' ? $usuario['id'] : 0;
                json_ok(['ventas' => $modelo->listar($idCliente)]);
                break;

            case 'crear':
                $usuario = require_role(['empleado', 'gerente', 'administrador']);
                $datos = body();
                requeridos($datos, ['id_reserva', 'metodo_pago']);
                $metodo = opcion($datos, 'metodo_pago', ['efectivo', 'tarjeta']);
                $id = $modelo->crearDesdeReserva(entero($datos, 'id_reserva'), $metodo, $usuario['id']);
                json_ok(['id_venta' => $id, 'mensaje' => 'Venta realizada y registrada en caja.'], 201);
                break;

            case 'autocobro':
                $usuario = require_login();
                $datos = body();
                $metodo = opcion($datos, 'metodo_pago', ['efectivo', 'tarjeta']);
                $items = $datos['items'] ?? null;
                if (!is_array($items) || $items === []) {
                    json_error('Agrega al menos un producto al carrito.', 422);
                }
                if (count($items) > 20) {
                    json_error('El carrito admite hasta 20 productos distintos.', 422);
                }

                $limpios = [];
                foreach ($items as $item) {
                    if (!is_array($item)) {
                        json_error('Hay un producto inválido en el carrito.', 422);
                    }
                    $id = filter_var($item['id_producto'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
                    $cantidad = filter_var($item['cantidad'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
                    if ($id === false || $cantidad === false) {
                        json_error('Hay un producto o una cantidad inválida en el carrito.', 422);
                    }
                    $limpios[] = ['id_producto' => (int) $id, 'cantidad' => (int) $cantidad];
                }

                try {
                    $id = $modelo->crearAutocobro((int) $usuario['id'], $limpios, $metodo);
                } catch (RuntimeException $e) {
                    json_error($e->getMessage(), 409);
                }
                json_ok([
                    'id_venta' => $id,
                    'recibo' => $modelo->recibo($id),
                    'mensaje' => 'Pago aceptado. Recoge tu comprobante.',
                ], 201);
                break;

            case 'recibo':
                $usuario = require_login();
                $idVenta = filter_var(
                    $_GET['id_venta'] ?? (body()['id_venta'] ?? null),
                    FILTER_VALIDATE_INT,
                    ['options' => ['min_range' => 1]]
                );
                if ($idVenta === false) {
                    json_error('El campo id_venta es obligatorio.', 422);
                }
                $venta = $modelo->recibo((int) $idVenta);
                if ($venta === null) {
                    json_error('La venta no existe.', 404);
                }
                if ($usuario['rol'] === 'cliente' && (int) $venta['id_cliente'] !== (int) $usuario['id']) {
                    json_error('No puedes consultar el comprobante de otra persona.', 403);
                }
                json_ok(['venta' => $venta]);
                break;

            case 'cancelar':
                $usuario = require_role(['empleado', 'gerente', 'administrador']);
                $datos = body();
                requeridos($datos, ['id_venta']);
                $modelo->cancelar(entero($datos, 'id_venta'), $usuario['id'], texto($datos, 'motivo', 150));
                json_ok(['mensaje' => 'Venta cancelada; el inventario y la caja se actualizaron.']);
                break;

            default:
                json_error('Acción no válida.', 400);
        }
    }
}

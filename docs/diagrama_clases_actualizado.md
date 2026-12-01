# Diagrama de clases actualizado — ChangosGames

Versión editable en Mermaid del diagrama de clases original
(`Diagrama de clases de ChangosGame (3).pdf`). Se agregó el atributo
`etiquetas` a **Producto** y la enumeración **Etiqueta** para generar
recomendaciones según los gustos del cliente.

> El PDF original no se modificó. Este archivo es la fuente versionada del
> cambio y GitHub lo renderiza automáticamente.

```mermaid
classDiagram
    direction LR

    class Usuario {
        +int id_usuario
        +int id_rol
        +string nombre
        +string correo
        +string usuario
        +string password_hash
        +bool activo
        +bool preferencias_definidas
        +datetime creado_en
        +crear()
        +cambiarRol()
        +listar()
    }

    class Rol {
        +int id_rol
        +string nombre
    }

    class Producto {
        +int id_producto
        +string nombre
        +string catalogo
        +string categoria
        +string clasificacion
        +string lote
        +decimal precio
        +Estado estado
        +bool activo
        +Etiqueta[] etiquetas
        +listar()
        +buscar()
        +ingresar()
        +actualizar()
        +sincronizarEtiquetas()
    }

    class Inventario {
        +int id_inventario
        +int id_producto
        +int cantidad_de_productos
        +datetime actualizado_en
    }

    class Etiqueta {
        <<enumeration>>
        plataformas
        2d
        3d
        primera_persona
        tercera_persona
        carreras
        deportes
        arcade
        aventura
        rol
        puzzle
        estrategia
        terror
        fantasia
        indie
        multijugador
        cooperativo
    }

    class ProductoEtiqueta {
        +int id_producto
        +int id_etiqueta
    }

    class UsuarioEtiqueta {
        +int id_usuario
        +int id_etiqueta
    }

    class Reserva {
        +int id_reserva
        +int id_cliente
        +int id_producto
        +int cantidad
        +string metodo_entrega
        +EstadoReserva estado
        +datetime vence_en
        +datetime creada_en
    }

    class Venta {
        +int id_venta
        +string numero_venta
        +int id_reserva
        +int id_cliente
        +int id_empleado
        +datetime fecha
        +decimal total_venta
        +string metodo_de_pago
        +string canal
        +EstadoVenta estado
        +crearDesdeReserva()
        +crearAutocobro()
        +cancelar()
        +recibo()
    }

    class VentaDetalle {
        +int id_detalle
        +int id_venta
        +int id_producto
        +int cantidad
        +decimal precio_unitario
    }

    class MovimientoCaja {
        +int id_movimiento
        +string tipo
        +string concepto
        +decimal monto
        +string metodo_pago
        +int id_venta
        +datetime creado_en
    }

    class Registro {
        +int id_registro
        +string tipo
        +int referencia_id
        +string descripcion
        +int id_usuario
        +datetime creado_en
    }

    class Estado {
        <<enumeration>>
        pristino
        dañado
    }

    class EstadoReserva {
        <<enumeration>>
        abierta
        reservada
        pagada
        entregada
        cancelada
        vencida
    }

    class EstadoVenta {
        <<enumeration>>
        pagada
        registrada
        cancelada
    }

    Usuario "1" --> "1" Rol : tiene
    Usuario "1" --> "0..*" Reserva : realiza
    Usuario "1" --> "0..*" Venta : compra
    Usuario "1" --> "0..*" Registro : genera

    Producto "1" --> "1" Inventario : stock
    Producto "1" --> "0..*" ProductoEtiqueta : clasificado por
    Etiqueta "1" --> "0..*" ProductoEtiqueta : aparece en
    Usuario "1" --> "0..*" UsuarioEtiqueta : prefiere
    Etiqueta "1" --> "0..*" UsuarioEtiqueta : gusta a

    Producto "1" --> "0..*" Reserva : se reserva
    Producto "1" --> "0..*" VentaDetalle : se vende
    Reserva "0..1" --> "1" Venta : origina
    Venta "1" --> "1..*" VentaDetalle : contiene
    Venta "1" --> "0..*" MovimientoCaja : asienta

    Producto ..> Etiqueta : usa
    Estado ..> Producto : estado
    EstadoReserva ..> Reserva : estado
    EstadoVenta ..> Venta : estado
```

## Cambios respecto al diagrama original

1. **Producto** incorpora `etiquetas: Etiqueta[]`, donde `Etiqueta` es una
   enumeración de características del videojuego.
2. Se agregan las clases de asociación `ProductoEtiqueta` (muchos a muchos
   producto–etiqueta) y `UsuarioEtiqueta` (gustos del cliente).
3. **Usuario** incorpora `preferencias_definidas`, que impide volver a capturar
   los gustos después del alta de la cuenta.
4. **Venta** incorpora `canal` (`mostrador` / `autocobro`), para distinguir las
   ventas hechas por un cajero de las hechas en el kiosco.
5. Se conservan las enumeraciones originales `Estado`, y se documentan
   `EstadoReserva` y `EstadoVenta` ya implementadas en la base de datos.

## Uso de las etiquetas para recomendar

- Al crear una cuenta de cliente se muestra un formulario pequeño con las
  etiquetas disponibles; el cliente elige entre 1 y 6.
- El alta guarda las preferencias en `usuario_etiquetas` y marca
  `usuarios.preferencias_definidas = 1`.
- La consulta de recomendaciones cuenta cuántas etiquetas comparte cada
  producto con el cliente y ordena por coincidencias, mostrando solo productos
  activos con existencias.
- El formulario de gustos **no** vuelve a aparecer después del alta.

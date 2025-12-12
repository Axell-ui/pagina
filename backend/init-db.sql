-- Crear la base de datos
CREATE SCHEMA IF NOT EXISTS `db_calzado` 
  DEFAULT CHARACTER SET utf8mb4 
  COLLATE utf8mb4_0900_ai_ci;

USE `db_calzado`;

-- ============================================
-- Tabla: usuarios
-- ============================================
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `nombre_usuario` VARCHAR(50) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `rol` ENUM('admin', 'cajero') NOT NULL,
  `fecha_creacion` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `nombre_usuario` (`nombre_usuario` ASC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================
-- Tabla: ventas
-- ============================================
CREATE TABLE IF NOT EXISTS `ventas` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `fecha_venta` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `usuario_id` INT NULL DEFAULT NULL,
  `impuestos` DECIMAL(10,2) NOT NULL,
  `cliente_nombre` VARCHAR(255) NULL DEFAULT NULL,
  `cliente_documento` VARCHAR(255) NULL DEFAULT NULL,
  `comprobante` VARCHAR(20) NOT NULL,
  `valor_total_venta` DECIMAL(10,2) NOT NULL DEFAULT '0.00',
  `subtotal` DECIMAL(10,2) NOT NULL DEFAULT '0.00',
  `metodo_pago` VARCHAR(50) NOT NULL DEFAULT 'efectivo',
  `estado` VARCHAR(50) DEFAULT 'activa',
  PRIMARY KEY (`id`),
  UNIQUE INDEX `comprobante` (`comprobante` ASC),
  INDEX `usuario_id` (`usuario_id` ASC),
  CONSTRAINT `ventas_ibfk_1`
    FOREIGN KEY (`usuario_id`)
    REFERENCES `usuarios` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================
-- Tabla: productos
-- ============================================
CREATE TABLE IF NOT EXISTS `productos` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `referencia_numero` VARCHAR(50) NOT NULL,
  `nombre` VARCHAR(100) NULL DEFAULT '',
  `talla_numero` VARCHAR(10) NOT NULL,
  `color_nombre` VARCHAR(50) NOT NULL,
  `genero` ENUM('masculino', 'femenino', 'unisex') NOT NULL,
  `precio_venta` DECIMAL(10,2) NOT NULL DEFAULT '0.00',
  `stock` INT NOT NULL DEFAULT '0',
  `url_qr` TEXT NULL DEFAULT NULL,
  `serial_number` VARCHAR(6) NOT NULL,
  `fecha_creacion` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `ultima_actualizacion` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `serial_number` (`serial_number` ASC),
  UNIQUE INDEX `referencia_numero` (`referencia_numero` ASC, `talla_numero` ASC, `color_nombre` ASC, `genero` ASC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================
-- Tabla: detalle_ventas
-- ============================================
CREATE TABLE IF NOT EXISTS `detalle_ventas` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `venta_id` INT NOT NULL,
  `producto_id` INT NOT NULL,
  `cantidad` INT NOT NULL,
  `precio_unitario` DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `venta_id` (`venta_id` ASC),
  INDEX `producto_id` (`producto_id` ASC),
  CONSTRAINT `detalle_ventas_ibfk_1`
    FOREIGN KEY (`venta_id`)
    REFERENCES `ventas` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `detalle_ventas_ibfk_2`
    FOREIGN KEY (`producto_id`)
    REFERENCES `productos` (`id`)
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================
-- Tabla: ingresos_mercancia
-- ============================================
CREATE TABLE IF NOT EXISTS `ingresos_mercancia` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `producto_id` INT NOT NULL,
  `cantidad` INT NOT NULL,
  `tipo` ENUM('entrada', 'salida') NOT NULL,
  `n_vale` VARCHAR(50) NULL DEFAULT NULL,
  `fecha_corte` DATE NULL DEFAULT NULL,
  `observaciones` TEXT NULL DEFAULT NULL,
  `fecha` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `usuario_id` INT NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  INDEX `producto_id` (`producto_id` ASC),
  INDEX `usuario_id` (`usuario_id` ASC),
  CONSTRAINT `ingresos_mercancia_ibfk_1`
    FOREIGN KEY (`producto_id`)
    REFERENCES `productos` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `ingresos_mercancia_ibfk_2`
    FOREIGN KEY (`usuario_id`)
    REFERENCES `usuarios` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE ventas ADD COLUMN estado VARCHAR(50) DEFAULT 'activa';

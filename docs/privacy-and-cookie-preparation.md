# Preparación de privacidad, cookies y seguridad

Este archivo es una lista de revisión interna, no una política legal publicada. Antes de redactar políticas finales hay que confirmar los datos de la entidad responsable y las decisiones de conservación.

## Datos y flujos que ya aparecen en el código

- Solicitudes de acceso: nombre, apellido, email, mensaje opcional y estado de revisión. Si Supabase está conectado, se guarda una fila en `public.access_requests`.
- Recuperación: email de la cuenta y estado de la petición. El formulario abre Gmail con un texto preparado para `vsanremigio@gmail.com`; la persona todavía debe revisar y enviar el correo.
- Usuarios: email, nombre, apellido, rol, estado y metadatos de creación/actualización. La tabla `profiles` requiere emails en minúsculas y únicos.
- Autenticación: Supabase Auth procesa credenciales y sesiones. El cliente de Supabase conserva la sesión en almacenamiento del navegador. La demo conserva registros simulados en `localStorage`.
- Auditoría: `public.logs` conserva cambios del catálogo y perfiles.
- Proveedores visibles en el código: Supabase, Google Fonts en la consola y Gmail cuando una persona abre el formulario de correo. El proveedor de correo no envía nada hasta que la persona pulsa Enviar.
- Para rellenar el borrador, Gmail/Outlook web reciben nombre, email y mensaje en los parámetros de la URL de composición. Antes de publicar, evaluar un enlace `mailto:` al cliente elegido o un flujo de envío con proveedor, y dejar claro al usuario qué datos se transfieren al abrir el borrador.

## Decisiones necesarias antes de publicar una política

- Identidad legal y datos de contacto de la entidad responsable; email para privacidad y solicitudes de derechos.
- Finalidad y base legal para cada dato, incluidos usuarios internos, solicitudes de acceso y auditoría.
- Plazos de conservación y borrado para solicitudes rechazadas/completadas, perfiles inactivos y logs.
- Procesadores, ubicaciones de alojamiento, transferencias internacionales y contratos/DPA aplicables a Supabase, GitHub Pages y Google Fonts.
- Qué almacenamiento del navegador es estrictamente necesario para autenticación, y si Google Fonts debe seguir cargándose desde Google o alojarse localmente.
- Texto visible junto a las solicitudes de acceso y recuperación; aviso de que la información también puede copiarse a un email enviado por la persona.
- Procedimiento para corregir datos, revocar cuentas, atender solicitudes de privacidad y gestionar incidentes.

## Revisión técnica de seguridad pendiente

- Confirmar en el proyecto remoto la configuración equivalente a `supabase/config.jsonc`: signups públicos desactivados, confirmación de email activa, redirects exactos de producción, mínimo de contraseña y expiración de enlaces.
- Revisar MFA para los Admin y propietarios del proyecto. La demo no implementa MFA de aplicación.
- Evaluar CAPTCHA o protección adicional si aumentan las solicitudes públicas; el RPC actual normaliza email y limita solicitudes repetidas por dirección.
- Definir una retención y exportación para los datos de actividad antes de producción.
- Comprobar encabezados de seguridad y dependencias externas de la página estática.

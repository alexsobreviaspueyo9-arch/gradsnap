# GradSnap — pendientes

Actualizado: 2026-11-18. Marca con [x] lo que esté hecho.

## Emails (dominio gradsnap.app)
- [ ] Configurar Resend como SMTP en Supabase (Authentication → Emails → SMTP Settings:
      host `smtp.resend.com`, puerto `465`, usuario `resend`, contraseña = API key de Resend,
      remitente `no-reply@gradsnap.app`, nombre `GradSnap`). Subir el rate limit de emails a ~30/h.
- [ ] Prueba de registro en https://www.gradsnap.app/register con
      `alexsobreviaspueyo9+prueba@gmail.com`: comprobar que el email de confirmación llega
      desde `no-reply@gradsnap.app` y si cae en spam.
- [ ] Después de la prueba: pedir a Claude el SQL para borrar esa cuenta de prueba.
- [x] Emails de reserva (cliente, fotógrafo, confirmada) y aviso de mensajes nuevos por email.

## Contenido pendiente (lo escribe el dueño)
- [ ] `/contact`: texto "Who is behind GradSnap" (ahora es un TODO visible). Pasarle a Claude:
      nombre(s) y rol de cada uno; dónde estáis (ciudad/país o solo "Virginia"); 1-2 frases de por
      qué hacéis GradSnap; opcional foto o LinkedIn. Claude lo redacta en inglés.
- [ ] Galería de la portada: fotos reales (ahora son de Unsplash con la etiqueta "Example photo").
      Por cada foto: el archivo (carpeta + ruta), nombre del fotógrafo y su @ de Instagram, y su
      permiso para usarla en la portada (un "sí" por mensaje basta). Claude lo pone en
      `src/lib/gallery.ts`.
- [ ] Cloudflare Email Routing: `hola@gradsnap.app` → `soulmaxxing5@gmail.com` (verificar el
      destino desde esa cuenta y probar enviando un email).
- [ ] Abogado: secciones 6-9 de las Photographer terms (marcadas como placeholder) y revisar
      `docs/legal/photographer-agreement-2026-10.md`.
- [ ] Founding photographers: condiciones (TODO, sin números).

## Reclutamiento de fotógrafos (fase 1 publicada, commit b9b523e)
- [x] Migración ejecutada, variables en Vercel, commit y push.
- [x] Comprobado /admin/leads con el email de admin.
- [x] Agente semanal en GitHub Actions funcionando (lunes 9:00 Virginia). Si queda la tarea local:
      `schtasks /Delete /TN "GradSnap find-leads" /F`.
- [ ] Noviembre 2027: renovar `CLAUDE_CODE_OAUTH_TOKEN` (el de `claude setup-token` dura ~1 año).
- [x] Fase 2 publicada (commit 4f0cb24), SQL ejecutada, importar y enriquecer probados.
- [x] Concierge publicado (commit 209eb7d), SQL ejecutada.
- [ ] Probar el concierge: lead en "Respondió" → "Crear perfil borrador" → abrir el enlace
      en incógnito con una cuenta de fotógrafo de prueba → reclamar.
- [ ] Siguientes fases: envío de emails de captación.

## Antes del lanzamiento oficial
- [ ] Páginas legales: privacidad y términos + PostHog sin cookies. Hace falta: titular,
      país y email de contacto (ya existe hola@gradsnap.app).
- [ ] Supabase gratis se pausa tras ~7 días sin uso: decidir plan Pro o asumir el riesgo.
- [ ] Probar en la web real: reserva con el enlace personal de un fotógrafo de prueba (emails +
      contador "from your link").

## Mejoras del chat
- [ ] Insignia de mensajes sin leer en la web (el email ya existe).

## Mejoras UX (commits 157996d, 1a0dc0d, 5e8a331, a75bd7b — publicadas 20/11)
- [x] SQL ejecutada, `CRON_SECRET` en Vercel, push hecho.
- [ ] Comprobar en Vercel → Settings → Cron Jobs que aparece `/api/cron/reminders`.
- [ ] Prueba de punta a punta en la web real (paquete, reserva en 3 pasos, entregado, reseña).
- [ ] Verificar en el campus las coordenadas de los puntos de foto (`src/lib/campus-spots.ts`,
      marcadas TODO-verify) y añadir fotos con permiso si se quiere.
- [ ] `/accessibility`: poner el email de contacto de accesibilidad (ahora TODO).

## Primavera 2027
- [ ] Activar comisiones/pagos (PAYMENTS_ENABLED=true + Stripe). El código de tarifas y política
      de cancelación ya existe dormido; revisar el texto de /fotografos ("0% commission").

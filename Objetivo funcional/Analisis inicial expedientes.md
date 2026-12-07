# Deneb: análisis inicial de expedientes

**Estado:** borrador de descubrimiento funcional; no es todavía una especificación cerrada.  
**Fuentes:** [Objetivo funcional](./Objetivo%20de%20Deneb.txt), [campos comunes](./Comun.txt), [Helvetia](./Helvetia.txt), [Murimar](./Murimar.txt), [Occident](./Occident.txt) y las capturas de [Murimar - evolutivo](./adjuntos/IMG20261124195050.jpg), [Murimar - estado](./adjuntos/IMG20261124195053.jpg), [Murimar - agenda](./adjuntos/IMG20261124195056.jpg) y [carpetas observadas](./adjuntos/IMG20261124195531.jpg).

## 1. Objetivo del análisis

Identificar qué información y tareas se repiten en los expedientes de Helvetia, Murimar y Occident, qué cambia por contrato y qué términos o importes necesitan aclaración. La intención es comenzar con un núcleo común, sin perder las diferencias operativas de cada aseguradora.

En este documento, **Helvetia** es la grafía provisional del nombre que aparece como «Helveia» en el texto general y como «Helvetia» en el fichero específico.

## 2. Glosario inicial

| Término | Uso propuesto en Deneb | Observación |
| --- | --- | --- |
| Organización | Empresa que utiliza Deneb para gestionar expedientes. | Debe distinguirse de la aseguradora. La aplicación ya dispone de separación de datos por organización. |
| Aseguradora | Entidad como Helvetia, Murimar u Occident. | Puede tener acuerdos y reglas de tramitación distintos. |
| Contrato | Relación de trabajo configurada con una aseguradora. | En el uso inicial parece equivaler a «cliente/aseguradora», pero conviene confirmar si una aseguradora puede tener más de un contrato o modalidad. |
| Expediente | Caso de siniestro que se tramita y resuelve. | Se relaciona con un contrato y tiene identificador propio, datos, actividad y estado. |
| Número de siniestro / expediente | Referencia externa con la que la aseguradora identifica el caso. | Los nombres varían en los ficheros. Hay que confirmar si puede repetirse entre contratos. |
| Tramitador | Persona del equipo que lleva el expediente. | «Tramitado por» y «Tramitador» parecen referirse a una asignación interna. |
| Asegurado | Persona o entidad asegurada, con sus datos de contacto. | Está presente en los tres contratos. |
| Causante / tercero responsable | Persona o entidad a quien se atribuye la responsabilidad del siniestro. | En los textos se usan ambos términos para la misma sección; el nombre final debería evitar confundir responsabilidad atribuida con responsabilidad ya aceptada. |
| Estado | Situación actual del expediente durante la gestión. | Algunas opciones de Access parecen mezclar fase, resultado y motivo de cierre. |
| Evolutivo | Historial cronológico de notas o eventos del expediente. | Debe conservar entradas anteriores, con fecha y texto. |
| Agenda | Acción o recordatorio asociado al expediente y a una fecha. | Las capturas muestran fecha, código y acción/texto. |
| Coste / concepto | Partida económica individual relacionada con la reclamación o gestión. | No asumir todavía que «coste», «importe a reclamar» e «importe pagado» significan lo mismo. |
| Recobro / pago | Importe recibido, pendiente o distribuido, posiblemente en varios movimientos. | Para Occident se anotan pagos parciales con fecha, importe y pagador. |

## 3. Matriz de campos observados

«Común» significa que el campo aparece en el listado común o en más de una fuente; no implica que su definición esté ya acordada.

| Área | Campos observados | Presencia / notas |
| --- | --- | --- |
| Identificación y gestión | Número de siniestro/expediente; persona de contacto de la aseguradora; tramitador | Comunes. El nombre del contacto aparece particularizado por aseguradora en los ficheros. |
| Referencias y clasificación | Nat. Suisse referencia; ramo; tipo de siniestro; causa; garantía(s) | Nat. Suisse referencia: Helvetia. Ramo: Occident y ramo de póliza: Murimar. Tipo y causa: Murimar y Occident. Garantías: Murimar. |
| Asegurado | Nombre y demás datos de contacto | Común a los tres. Los ficheros no detallan qué datos componen «todos los datos». |
| Descripción | Descripción del siniestro; descripción de daños; observaciones | La descripción aparece como común. Tipo y campos exactos de observaciones varían por contrato. |
| Tercero responsable | Nombre y demás datos de contacto | Común a los tres. Falta precisar qué datos se necesitan y si puede haber varios terceros por expediente. |
| Fechas del expediente | Entrada; ocurrencia; prescripción; terminación; próximo avance; fecha límite | La mayoría aparecen en común o en más de un contrato. «Fecha límite» figura en Occident y como dudosa en el texto común. |
| Importes generales | Concepto/importe de reparaciones solicitadas; importe a cobrar; ofertado; recobrado | Aparecen en el listado común. Definir la relación entre ellos y si algunos son totales calculados. |
| Evolutivo | Fecha; evento o información | Común a los tres. La captura de Murimar muestra varias notas cronológicas. |
| Agenda | Fecha; código; texto/acción; referencia al siniestro/expediente | Común. La referencia debería quedar asociada al expediente, aunque Access la muestre como campo. |
| Datos judiciales | Paso a vía judicial y fecha; fecha de petición | Murimar incluye fecha de pase a vía judicial; Helvetia incluye fecha de petición en un estado. No parecen ser necesariamente la misma fecha. |

### Diferencias económicas destacadas

- **Murimar:** conceptos con importe a reclamar, total, importe reclamado/recobrado y estado.
- **Occident:** conceptos con importe pagado, pendiente, a cobrar, ofertado y recobrado; acumulados y valores como «Total R definitivo», «Suma concurrente» y «cuota reparto». También aparecen pagos parciales con fecha, importe y pagador.
- **Helvetia:** el texto común incluye varios importes; el fichero específico menciona «Gastos asociados???» sin describir su estructura.

Como hipótesis de diseño, los movimientos de costes y pagos deberían poder registrarse por separado. Los totales y acumulados podrían derivarse de esos movimientos si las reglas de cálculo se confirman; no conviene fijarlos todavía como campos calculados sin conocer su significado.

## 4. Estados: vocabulario observado y agrupación provisional

Las listas actuales contienen nombres y niveles distintos. Por ejemplo, «Pendiente respuesta causante» describe una fase; «Fallido» o «Improcedente» parecen resultados, y «Falta de pruebas» o «Prescrito» parecen motivos. Se propone analizarlos por separado, sin aprobar aún una lista unificada:

| Grupo funcional provisional | Ejemplos observados |
| --- | --- |
| En gestión / localización | Iniciadas gestiones; localizando referencias. |
| Pendiente de respuesta o documentación | Pendiente respuesta causante/compañía; pendiente documentación o información; pendiente respuesta eléctrica. |
| Responsabilidad / oferta | Aceptan responsabilidad; pendiente aceptación de oferta; pendiente respuesta SGR. |
| Pendiente de cobro | Pendiente pago; pago a plazos; pendiente recepción de pago. |
| Vía judicial | Pasa a acción judicial; acción judicial. |
| Cerrado con recuperación o pago | Recobro; cobrado; pagado; cobrado 100% / menos. |
| Cerrado sin recuperación o no viable | Fallido; improcedente; gestión no rentable; no reclamable. |
| Motivo o detalle de cierre | Falta de pruebas; identificación insuficiente; prescrito; culpa del asegurado; convenio; otros. |

Esta agrupación es una herramienta para comparar, no una propuesta definitiva de flujo. Las opciones específicas se encuentran en [Helvetia](./Helvetia.txt), [Murimar](./Murimar.txt) y [Occident](./Occident.txt); varias tienen subopciones y fechas asociadas.

## 5. Puntos por validar antes de cerrar el modelo

1. **Organizaciones y contratos:** ¿Deneb se usará por una única empresa gestora o por varias? ¿Puede una misma aseguradora tener varios contratos, productos o circuitos de trabajo?
2. **Identificadores:** ¿El número externo es único dentro de cada contrato? ¿Puede existir un número interno propio de Deneb?
3. **Personas:** ¿Un expediente puede tener varios asegurados, causantes o contactos? ¿Qué datos de contacto son necesarios?
4. **Importes:** definir «a cobrar», «a reclamar», «ofertado», «pagado», «recobrado» y los totales/acumulados de Occident. Confirmar moneda, impuestos y si hay pagos parciales.
5. **Costes y gastos:** aclarar la diferencia entre coste de reparación, importe reclamado, gasto de gestión y gasto asociado (por ejemplo, burofax o telegramas).
6. **Fechas:** precisar «fecha límite», «próximo avance», prescripción y terminación; aclarar por qué entrada y ocurrencia aparecen también en la sección de costes de Occident.
7. **Estados:** decidir cuáles representan la fase vigente, cuáles el resultado final y cuáles un motivo. Confirmar qué transiciones se permiten y si cada contrato mantiene opciones propias.
8. **Agenda y evolutivo:** confirmar si una tarea puede tener responsable, completada/cancelada y recordatorio; y si una nota puede modificarse o debe quedar como historial inmutable.
9. **Campos específicos:** confirmar el significado de «Nat. Suisse referencia», «Total R definitivo», «Suma concurrente», «cuota reparto», «Gastos asociados» y «pagado - factura».
10. **Documentos:** las capturas no permiten definir todavía adjuntos, documentos recibidos ni su relación con el expediente.

## 6. Ejercicio conceptual con casos ficticios

Los siguientes casos son inventados únicamente para comprobar la estructura. No proceden de expedientes reales y no confirman reglas, cálculos ni valores admitidos por las aseguradoras.

### Helvetia — gestión de un siniestro eléctrico

Un expediente ficticio tiene número externo, referencia Nat. Suisse, contacto de la aseguradora y tramitador. Incluye datos del asegurado y del tercero, descripción de daños, fechas relevantes y los importes generales del listado común. Se registra una nota en el evolutivo y una acción futura en la agenda; el estado permanece en «Pendiente respuesta causante».

**Qué permite comprobar:** que la referencia Nat. Suisse sea un dato específico del contrato y que evolutivo y agenda sean listas de entradas asociadas al expediente, en vez de un único texto que se reemplaza.

### Murimar — reclamación con varios conceptos

Un expediente ficticio incluye tipo, causa, ramo de póliza y garantía. La reclamación se compone de dos conceptos económicos, cada uno con su importe y situación. Se registran una nota de seguimiento y una fecha para la próxima acción; el expediente está en «Pte doc / info Murimar».

**Qué permite comprobar:** que un expediente pueda tener varios conceptos económicos y que las clasificaciones específicas de Murimar no deban aparecer necesariamente en los demás contratos.

### Occident — recuperación mediante pagos parciales

Un expediente ficticio contiene ramo, tipo y causa. Se registran dos movimientos de pago en fechas diferentes, cada uno con importe y pagador, mientras el expediente sigue pendiente de completar el cobro. También se conserva el historial de gestiones y una próxima acción en agenda.

**Qué permite comprobar:** que los pagos parciales sean movimientos individuales y que el importe acumulado pueda calcularse a partir de ellos, si se confirma esa regla. No se asignan importes ni se presupone qué significa «Total R definitivo».

### Resultado provisional del ejercicio

- El expediente necesita datos comunes y una sección para datos particulares del contrato.
- Evolutivo, agenda, conceptos económicos y pagos pueden contener varios registros por expediente.
- Estado, resultado final y motivo de cierre conviene tratarlos como conceptos distintos hasta validar el flujo.
- El ejercicio no resuelve los significados pendientes ni determina qué campos son obligatorios.

## 7. Primer flujo propuesto: abrir y llevar un expediente

Este sería un primer incremento funcional acotado: que el equipo pueda registrar un siniestro, encontrarlo y dejar constancia de su seguimiento. Es una propuesta para revisar, no una especificación aprobada.

### A. Listado de expedientes

Mostrar los expedientes de la organización del usuario, con búsqueda por número externo y filtros por contrato y estado. Como columnas iniciales: número externo, contrato, asegurado, estado y próximo avance (la fecha del expediente). Las acciones de agenda se consultan en la ficha.

### B. Alta

1. Seleccionar uno de los contratos activos.
2. Introducir el número de siniestro/expediente de la aseguradora.
3. Registrar el tramitador, los datos del asegurado, la información básica del siniestro y las fechas conocidas.
4. Mostrar los campos específicos correspondientes al contrato seleccionado, sin pedir campos de otras aseguradoras.
5. Asignar un estado inicial del catálogo de ese contrato.

Como punto de partida, no se impediría guardar por faltar datos que aún no sabemos si son obligatorios. Número externo y contrato parecen identificadores esenciales, pero su obligatoriedad y unicidad deben confirmarse.

### C. Ficha y seguimiento

La ficha mostraría secciones para **Datos**, **Asegurado y tercero**, **Datos del contrato**, **Estado**, **Evolutivo** y **Agenda**. Desde ella se podría:

- Consultar y modificar datos del expediente.
- Añadir una nota nueva al evolutivo, conservando las anteriores.
- Programar una acción con fecha, código y texto; la acción queda vinculada al expediente.
- Cambiar el estado usando opciones válidas para el contrato.

Propuesta de trazabilidad: cada cambio de estado registra el estado anterior, el nuevo y cuándo se hizo. El usuario que realizó el cambio también podría guardarse para saber quién lo hizo; esto encaja con las cuentas de usuario existentes, pero hay que validarlo funcionalmente.

### D. Fuera de este primer incremento

- Cálculos de reclamación, recobro, pagos parciales y gastos: los significados de varios importes todavía no están claros.
- Configuración de plantillas por usuarios, importación de datos, adjuntos e integraciones.
- Informes económicos o de productividad.

No significa que estas funciones no sean importantes; se separarían para poder aclarar primero sus reglas y probar la operativa básica del expediente.

## 8. Criterios de aceptación iniciales

1. Un usuario autorizado puede crear un expediente para un contrato y verlo en el listado.
2. Puede localizarlo por su número externo y filtrar por contrato y estado.
3. La ficha muestra los datos comunes y sólo los campos específicos del contrato seleccionado.
4. Puede añadir varias notas y varias acciones sin que se sobrescriban las anteriores.
5. Puede cambiar el estado y consultar el estado vigente; el cambio deja un registro histórico.
6. La información de expedientes queda limitada a la organización correspondiente, siguiendo el aislamiento multiempresa existente en Deneb.

## 9. Decisiones acordadas para la primera versión

- Cada organización que utiliza Deneb tiene sus propios contratos con aseguradoras. Al crear la organización se provisionan Helvetia, Murimar y Occident.
- Los administradores pueden crear contratos adicionales y copiar en ellos los estados de un contrato activo elegido como modelo; la copia es independiente.
- Modificar un contrato permite cambiar código y nombre, excepto los códigos estables de Helvetia, Murimar y Occident. Darlo de baja solo lo inactiva y lo excluye de nuevas altas, sin borrar los expedientes asociados; puede reactivarse.
- El borrado físico de un contrato desde la base de datos debe eliminar en cascada sus estados, expedientes y entradas de historial. No existe borrado físico desde la aplicación.
- Los campos específicos de esos tres contratos se implementan como campos tipados explícitos. Las plantillas configurables quedan para una fase posterior.
- Se conservan etiquetas de estado por aseguradora y se les asignan categorías comunes para poder agruparlas. No se sustituye el vocabulario de cada contrato por un único estado global.

## 10. Criterios implementados y límites provisionales

- El número externo es obligatorio en el alta y se normaliza a mayúsculas; no se repite dentro del mismo contrato y organización. Es una decisión de implementación inicial que se puede revisar si la operativa real lo requiere.
- Los datos de personas y fechas, excepto los identificadores y el estado inicial, se pueden dejar vacíos y completar después. El tramitador es opcional; al asignarlo se elige de la lista de usuarios activos de la misma organización.
- El catálogo de estados inicial cubre las opciones principales listadas; faltan subopciones y motivos detallados de cierre. Las categorías actuales son agrupaciones provisionales.
- Los campos económicos no se incluyen en esta primera pantalla. Costes, recobros, pagos parciales, adjuntos, importación e integración quedan pendientes de definir.

## 11. Decisiones funcionales aún pendientes

- Qué datos mínimos de contacto deben guardarse para asegurado y tercero.
- Si una persona puede tener varios asegurados, responsables o contactos en un mismo expediente.
- Los significados y cálculos de importes, costes, pagos, recobros y gastos asociados.
- Los estados/subestados completos, transiciones permitidas, resultados y motivos de cierre.
- Si las acciones de agenda se completan/cancelan y cómo mostrar cuál es la siguiente acción pendiente.
- Qué roles pueden consultar y modificar expedientes si se requieren permisos más detallados que los actuales.

Estas decisiones no impiden usar el primer flujo, pero sí deben confirmarse antes de ampliar las reglas económicas, los estados finales o la automatización del seguimiento.

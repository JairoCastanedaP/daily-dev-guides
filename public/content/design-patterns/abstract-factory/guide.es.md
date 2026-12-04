# Abstract Factory

> **En una frase:** ofrece una interfaz para crear **familias de objetos relacionados** sin nombrar sus clases concretas.

**Categoría:** creacional · **También conocido como:** Kit

## El problema

Tu aplicación guarda facturas en la nube y publica un evento cuando se guarda un archivo. Corre en **AWS**, así que el código está lleno de esto:

```java
FileStorage storage = new S3Storage(s3Client);
MessageQueue queue = new SqsQueue(sqsClient);
```

Un cliente grande quiere correrla en **Azure**. Ahora necesitas `BlobStorage` y `ServiceBusQueue`, y debes tener cuidado: **S3 + Service Bus** en el mismo despliegue sería un desastre (credenciales distintas, regiones distintas, redes distintas). Los objetos vienen en **familias** que no se deben mezclar.

## La solución

Un **objeto fábrica por familia**. El cliente le pide a la fábrica todo lo que necesita, y la fábrica garantiza que todos los productos van juntos.

![Una matriz de fábricas (filas) y productos (columnas): elegir una fábrica elige toda la fila](abstract-factory.es.svg)

## La estructura

Cinco roles: **Productos abstractos** (`FileStorage`, `MessageQueue`), **Productos concretos** (uno por familia), la **Fábrica abstracta** (`CloudFactory`), las **Fábricas concretas** (`AwsFactory`, `AzureFactory`) y el **Cliente**. El diagrama se construye solo, paso a paso:

```widget
{ "type": "uml", "src": "abstract-factory-uml.json" }
```

## Míralo en acción

Del archivo de configuración a la subida del archivo, sin que el servicio mencione nunca AWS:

```widget
{ "type": "flow", "src": "abstract-factory-flow.json" }
```

## Ejemplo: un servicio de documentos independiente de la nube

```java
// Productos abstractos
public interface FileStorage  { String upload(String name, byte[] content); }
public interface MessageQueue { void publish(Object event); }

// Fábrica abstracta
public interface CloudFactory {
    FileStorage createStorage();
    MessageQueue createQueue();
}

// Una fábrica concreta por familia
public class AwsFactory implements CloudFactory {
    public FileStorage createStorage() { return new S3Storage(S3Client.create()); }
    public MessageQueue createQueue()  { return new SqsQueue(SqsClient.create()); }
}

public class AzureFactory implements CloudFactory {
    public FileStorage createStorage() { return new BlobStorage(blobServiceClient); }
    public MessageQueue createQueue()  { return new ServiceBusQueue(serviceBusClient); }
}

// Una familia para pruebas: sin nube, sin Docker
public class InMemoryFactory implements CloudFactory {
    public FileStorage createStorage() { return new MapStorage(); }
    public MessageQueue createQueue()  { return new ListQueue(); }
}

// El cliente: solo interfaces
@Service
public class DocumentService {
    private final FileStorage storage;
    private final MessageQueue queue;

    public DocumentService(CloudFactory cloud) {
        this.storage = cloud.createStorage();
        this.queue = cloud.createQueue();
    }

    public void store(Invoice invoice) {
        String url = storage.upload(invoice.fileName(), invoice.pdf());
        queue.publish(new InvoiceStored(invoice.id(), url));
    }
}
```

Elegir la familia **una sola vez**, al arrancar, con Spring:

```java
@Configuration
class CloudConfig {

    @Bean
    @ConditionalOnProperty(name = "cloud.provider", havingValue = "aws")
    CloudFactory awsFactory() { return new AwsFactory(); }

    @Bean
    @ConditionalOnProperty(name = "cloud.provider", havingValue = "azure")
    CloudFactory azureFactory() { return new AzureFactory(); }
}
```

## Factory Method vs. Abstract Factory

| | Factory Method | Abstract Factory |
| --- | --- | --- |
| Crea | **Un** producto | Una **familia** de productos |
| Mecanismo | **Herencia**: una subclase sobrescribe un método | **Composición**: pasas un objeto fábrica |
| Quién elige | La subclase que instancias | El objeto fábrica que inyectas |
| Pregunta típica | "¿Qué canal usa este notificador?" | "¿Qué nube / base de datos / tema usa toda la app?" |

> Suelen aparecer juntos: cada método de una fábrica abstracta es un método fábrica.

## El compromiso: familias fáciles, productos caros

- ✅ **Familia nueva** (p. ej. Google Cloud): escribe una fábrica nueva + sus productos. Nada más cambia.
- ❌ **Tipo de producto nuevo** (p. ej. una `Cache`): agrega `createCache()` a la interfaz **e** impleméntalo en **todas** las fábricas.

Diseña la fábrica abstracta alrededor de tipos de producto **estables**.

## En Java y Spring

- **`DocumentBuilderFactory` / `TransformerFactory`** (XML): `newInstance()` devuelve una fábrica específica del proveedor que crea objetos de parser compatibles.
- **JDBC**: una `Connection` actúa como fábrica de `Statement`, `PreparedStatement` y `CallableStatement` del mismo driver.
- Los **perfiles de Spring** (`@Profile("aws")`) y los **beans condicionales** (`@ConditionalOnProperty`) son la forma habitual de elegir la fábrica concreta.

## Ventajas

- **Consistencia:** los productos de la misma fábrica siempre funcionan juntos.
- **Aislamiento:** el cliente solo conoce interfaces; los nombres de proveedores desaparecen del código de negocio.
- **Familias intercambiables:** cambias de proveedor con un valor de configuración.
- **Ideal para pruebas:** una familia en memoria reemplaza la infraestructura real.

## Desventajas

- **Muchos tipos:** interfaces + fábricas + productos por cada familia.
- **Los tipos de producto nuevos son costosos:** todas las fábricas deben cambiar.
- **Puede ser sobreingeniería** si solo tienes una familia y ningún plan real para una segunda.

## Cuándo usarlo

- ✅ El sistema debe funcionar con **varias familias** de objetos relacionados (proveedores cloud, motores de base de datos, temas de UI, proveedores de pago con cliente + verificador de webhooks + API de reembolsos).
- ✅ Debes **garantizar** que nunca se combinen objetos de familias distintas.
- ✅ Quieres cambiar toda la infraestructura en las pruebas.
- ❌ Creas un solo tipo de objeto: usa Factory Method o una simple factory.

## Errores comunes

1. Elegir la fábrica con `if (provider == AWS)` en muchos lugares, en vez de una vez al arrancar.
2. Dejar que tipos específicos del proveedor se filtren por las interfaces (`S3Object` devuelto por `FileStorage`).
3. Meter demasiados tipos de producto en una sola fábrica: divide por responsabilidad.
4. Construirla "por si acaso" con una sola familia.

## Patrones relacionados

- **Factory Method:** la pieza base de cada método de creación.
- **Singleton:** las fábricas concretas suelen ser instancias únicas (beans de Spring).
- **Facade:** puede ocultar una familia de subsistemas detrás de una API más simple.

## Puntos clave

- Abstract Factory crea **familias** de objetos que van juntos.
- Una **fábrica concreta por familia**; el cliente solo ve **interfaces**.
- Es fácil agregar familias, **difícil agregar tipos de producto**.
- En Spring, elige la fábrica **una vez** con perfiles o beans condicionales.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```

# Abstract Factory

> **In one sentence:** provide an interface for creating **families of related objects** without naming their concrete classes.

**Category:** creational · **Also known as:** Kit

## The problem

Your application stores invoices in the cloud and publishes an event when a file is saved. It runs on **AWS**, so the code is full of this:

```java
FileStorage storage = new S3Storage(s3Client);
MessageQueue queue = new SqsQueue(sqsClient);
```

A big client wants to run it on **Azure**. Now you need `BlobStorage` and `ServiceBusQueue`, and you must be careful: **S3 + Service Bus** in the same deployment would be a disaster (different credentials, different regions, different networks). The objects come in **families** that must not be mixed.

## The solution

One **factory object per family**. The client asks the factory for everything it needs, and the factory guarantees that all the products belong together.

![A matrix of factories (rows) and products (columns): choosing a factory chooses the whole row](abstract-factory.svg)

## The structure

Five roles: **Abstract products** (`FileStorage`, `MessageQueue`), **Concrete products** (one per family), the **Abstract factory** (`CloudFactory`), **Concrete factories** (`AwsFactory`, `AzureFactory`) and the **Client**. The diagram builds itself, step by step:

```widget
{ "type": "uml", "src": "abstract-factory-uml.json" }
```

## See it in action

From the configuration file to the upload, without the service ever mentioning AWS:

```widget
{ "type": "flow", "src": "abstract-factory-flow.json" }
```

## Example: a cloud-agnostic document service

```java
// Abstract products
public interface FileStorage  { String upload(String name, byte[] content); }
public interface MessageQueue { void publish(Object event); }

// Abstract factory
public interface CloudFactory {
    FileStorage createStorage();
    MessageQueue createQueue();
}

// One concrete factory per family
public class AwsFactory implements CloudFactory {
    public FileStorage createStorage() { return new S3Storage(S3Client.create()); }
    public MessageQueue createQueue()  { return new SqsQueue(SqsClient.create()); }
}

public class AzureFactory implements CloudFactory {
    public FileStorage createStorage() { return new BlobStorage(blobServiceClient); }
    public MessageQueue createQueue()  { return new ServiceBusQueue(serviceBusClient); }
}

// A family for tests: no cloud, no Docker
public class InMemoryFactory implements CloudFactory {
    public FileStorage createStorage() { return new MapStorage(); }
    public MessageQueue createQueue()  { return new ListQueue(); }
}

// The client: only interfaces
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

Choosing the family **once**, at startup, with Spring:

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
| Creates | **One** product | A **family** of products |
| Mechanism | **Inheritance**: a subclass overrides one method | **Composition**: you pass a factory object |
| Who chooses | The subclass you instantiate | The factory object you inject |
| Typical question | "Which channel does this notifier use?" | "Which cloud / database / theme does the whole app use?" |

> They often appear together: each method of an abstract factory is a factory method.

## The trade-off: easy families, expensive products

- ✅ **New family** (e.g. Google Cloud): write one new factory + its products. Nothing else changes.
- ❌ **New kind of product** (e.g. a `Cache`): add `createCache()` to the interface **and** implement it in **every** factory.

Design the abstract factory around product kinds that are **stable**.

## In Java and Spring

- **`DocumentBuilderFactory` / `TransformerFactory`** (XML): `newInstance()` returns a provider-specific factory that creates matching parser objects.
- **JDBC**: a `Connection` acts as a factory for `Statement`, `PreparedStatement` and `CallableStatement` of the same driver.
- **Spring profiles** (`@Profile("aws")`) and **conditional beans** (`@ConditionalOnProperty`) are the usual way to pick the concrete factory.

## Advantages

- **Consistency:** products from the same factory always work together.
- **Isolation:** the client knows only interfaces; vendor names disappear from the business code.
- **Swappable families:** change the provider with one configuration value.
- **Great for tests:** an in-memory family replaces the real infrastructure.

## Disadvantages

- **Many types:** interfaces + factories + products for each family.
- **New product kinds are costly:** every factory must change.
- **Can be over-engineering** if you only have one family and no real plan for a second one.

## When to use it

- ✅ The system must work with **several families** of related objects (cloud providers, database vendors, UI themes, payment providers with client + webhook verifier + refund API).
- ✅ You must **guarantee** that objects of different families are never combined.
- ✅ You want to swap the whole infrastructure for tests.
- ❌ You create one kind of object: use Factory Method or a simple factory.

## Common mistakes

1. Choosing the factory with `if (provider == AWS)` in many places, instead of once at startup.
2. Letting provider-specific types leak through the interfaces (`S3Object` returned by `FileStorage`).
3. Putting too many product kinds in one factory: split by concern.
4. Building it "just in case" with a single family.

## Related patterns

- **Factory Method:** the building block of each creation method.
- **Singleton:** concrete factories are usually single instances (Spring beans).
- **Facade:** can hide a family of subsystems behind a simpler API.

## Key takeaways

- Abstract Factory creates **families** of objects that belong together.
- One **concrete factory per family**; the client sees only **interfaces**.
- It's easy to add families, **hard to add product kinds**.
- In Spring, pick the factory **once** with profiles or conditional beans.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```

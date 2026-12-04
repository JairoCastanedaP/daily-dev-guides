# Interfaces y clases abstractas

> **En una frase:** una **interfaz** es un **contrato** ("qué puedes hacer") que una clase puede implementar muchas veces, mientras que una **clase abstracta** es un **padre sin terminar** ("qué eres") que comparte estado y código con sus subclases; ninguna de las dos se puede crear con `new`.

**Cobertura OCP 1Z0-830:** clases y métodos abstractos, interfaces (métodos abstractos, `default`, `static` y `private`, constantes), modificadores implícitos, herencia múltiple de comportamiento y sus conflictos, interfaces funcionales.

## 1. ¿Para qué las necesitamos?

Un `Checkout` necesita cobrar a los clientes. Si depende de `CardPayment` directamente, agregar billeteras, transferencias o cripto implica cambiar `Checkout` cada vez. Si depende de un **contrato**, "cualquier cosa que pueda hacer `pay()`", los nuevos tipos de pago se conectan sin tocarlo.

![Bird extiende la clase abstracta Animal (un padre, es-un) e implementa las interfaces Flyable y Singer (muchas, puede-hacer)](is-a-can-do.es.svg)

## 2. Clases abstractas

```java
public abstract class Shape {                 // no se puede hacer new Shape()
    private final String name;                // ✅ estado
    protected Shape(String name) {            // ✅ constructor (lo llaman las subclases con super)
        this.name = name;
    }
    public abstract double area();            // sin cuerpo: las subclases DEBEN implementarlo
    public String describe() {                // ✅ método concreto y compartido
        return name + " with area " + area();
    }
}

public class Circle extends Shape {
    private final double radius;
    public Circle(double radius) { super("circle"); this.radius = radius; }
    @Override public double area() { return Math.PI * radius * radius; }
}
```

**Reglas:**
- Una clase con **al menos un** método abstracto **debe** ser abstracta. Una clase abstracta puede tener **cero** métodos abstractos.
- Un método abstracto **no tiene cuerpo** (`;` en lugar de `{ }`) y no puede ser `private`, `final` ni `static`.
- La **primera subclase concreta** debe implementar **todos** los métodos abstractos heredados.
- `abstract final class` es una contradicción: no compila.

## 3. Interfaces

![Dentro de la interfaz Flyable: una constante (public static final), un método abstracto (public abstract), un método default, un método estático y un método privado auxiliar, cada uno con sus modificadores implícitos](interface-members.es.svg)

```java
public interface Flyable {
    int MAX_ALTITUDE = 9000;                    // public static final (una constante)

    void fly();                                 // public abstract

    default void land() { log("landing"); }    // Java 8: tiene cuerpo
    static Flyable glider() { return () -> System.out.println("gliding"); }   // Java 8
    private void log(String s) { System.out.println(s); }                       // Java 9
}

public class Plane implements Flyable {
    @Override
    public void fly() { … }                     // debe ser PUBLIC
}

Flyable f = Flyable.glider();                   // métodos estáticos: se llaman sobre la interfaz
f.fly();
f.land();                                       // default heredado
```

- Una interfaz **no puede** tener campos de instancia ni constructores.
- Una interfaz puede **extender varias interfaces**: `interface Amphibious extends Flyable, Swimmer { }`.
- Una clase puede **implementar varias interfaces**: `class Duck implements Flyable, Swimmer`.

## 4. Juntándolas

Presiona **Play** para ver un diseño común: interfaz para el contrato, clase abstracta para el código compartido:

```widget
{ "type": "uml", "src": "payments-uml.json" }
```

## 5. Cuando dos padres tienen el mismo método default

```widget
{ "type": "flow", "src": "diamond-flow.json" }
```

```java
public class Duck implements Walker, Swimmer {
    @Override
    public String move() {                                  // obligatorio: resolver el conflicto
        return Walker.super.move() + " and " + Swimmer.super.move();
    }
}
```

**Reglas de resolución, en orden:**
1. **Gana la clase:** un método de la clase o de una superclase gana sobre cualquier default de interfaz.
2. **Gana la interfaz más específica:** si `Swimmer extends Walker`, el default de Swimmer gana sobre el de Walker.
3. Si no: **ambiguo** → debes sobrescribir.

## 6. Clase abstracta vs. interfaz

| | Clase abstracta | Interfaz |
| --- | --- | --- |
| Relación | **es-un** (`Circle` es un `Shape`) | **puede-hacer** (`Plane` puede volar) |
| Cuántas por clase | **Una** (`extends`) | **Muchas** (`implements`) |
| Campos de instancia (estado) | ✅ | ❌ solo constantes `public static final` |
| Constructores | ✅ | ❌ |
| Acceso de los métodos | Cualquiera (`private`, `protected`…) | `public` (y ayudantes `private`) |
| Métodos con cuerpo | ✅ | `default`, `static`, `private` |
| Ideal para | Estado y código compartidos en una familia | Contratos, plugins, lambdas |

> 💡 Opción por defecto: **interfaz**. Agrega una clase abstracta cuando varias implementaciones realmente comparten estado o código.

## 7. Interfaces funcionales

Una interfaz con **exactamente un método abstracto** se puede implementar con una **lambda**:

```java
@FunctionalInterface                       // opcional, pero el compilador verifica la regla
interface Discount {
    BigDecimal apply(BigDecimal price);    // el único método abstracto
    default Discount andThen(Discount next) { return p -> next.apply(apply(p)); }   // no cuenta
}

Discount tenPercent = price -> price.multiply(new BigDecimal("0.9"));
```

Los métodos heredados de `Object` (`equals`, `toString`) y los métodos `default`/`static`/`private` **no cuentan**. (Más en *Lambdas e interfaces funcionales*.)

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `new TipoAbstracto()` | No compila (un arreglo `new Shape[3]` sí) |
| Implementar un método de interfaz sin `public` | Acceso más débil → error de compilación |
| Falta un método abstracto en una clase concreta | Error de compilación (o declara la clase `abstract`) |
| `abstract` + `final` / `private` / `static` en un método | Error de compilación |
| Campos de interfaz | Siempre `public static final`: deben inicializarse, no se reasignan |
| Llamar un método `static` de interfaz sobre un objeto o subclase | No se hereda: usa `Interfaz.metodo()` |
| `super.metodo()` para un default | Usa `Interfaz.super.metodo()` |
| Dos defaults no relacionados con la misma firma | Hay que sobrescribir |
| Método de superclase vs default de interfaz | Gana la clase |
| Métodos `default` en una clase | `default` es solo para interfaces (¡en las clases es palabra del switch!) |
| Métodos `private` de interfaz | Permitidos desde Java 9, solo usables dentro de la interfaz |

## Puntos clave

- **Clase abstracta**: un padre sin terminar con estado, constructores y código; **una** por clase.
- **Interfaz**: un contrato; una clase puede implementar **muchas**; los métodos son `public` salvo los `private`.
- Los miembros de interfaz reciben **modificadores implícitos**: campos `public static final`, métodos `public abstract`.
- Los métodos `default` permiten que las interfaces **evolucionen sin romper** las implementaciones; los conflictos se deben **sobrescribir**.
- **Gana la clase** sobre los defaults de interfaz; `Interfaz.super.metodo()` llama a un default específico.
- Un método abstracto = **interfaz funcional** = usable con lambdas.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```

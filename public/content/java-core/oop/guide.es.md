# Programación orientada a objetos

> **En una frase:** una **clase** es un plano y un **objeto** es algo construido a partir de él; la POO organiza el código alrededor de objetos que **ocultan sus datos** (encapsulamiento), **reutilizan** el código de un padre (herencia) y **responden a la misma llamada a su manera** (polimorfismo).

**Cobertura OCP 1Z0-830:** clases, campos, métodos y constructores; orden de inicialización; modificadores de acceso; `static`; reglas de sobrecarga y sobrescritura; paso por valor; herencia, `super` y `this`; polimorfismo y casting; `final`; los métodos de `Object`.

## 1. Clases y objetos

![La clase Car como plano y tres objetos creados a partir de ella, cada uno con su propio color y velocidad](class-object.es.svg)

```java
public class Car {
    // CAMPOS: el estado de cada objeto
    private String color;
    private int speed;

    // CONSTRUCTOR: corre una vez, cuando se crea el objeto
    public Car(String color) {
        this.color = color;        // 'this' = el objeto que se está construyendo
    }

    // MÉTODOS: el comportamiento
    public void accelerate() {
        speed += 10;
    }

    public int getSpeed() { return speed; }
}

Car car1 = new Car("red");         // 'new' crea un objeto en el heap
Car car2 = new Car("blue");
car1.accelerate();                 // solo cambia car1
```

| Concepto | Significado |
| --- | --- |
| **Campo** | Una variable que pertenece al objeto (su estado) |
| **Método** | Una función que pertenece a la clase (su comportamiento) |
| **Constructor** | Mismo nombre que la clase, **sin tipo de retorno**; inicializa el objeto |
| **`this`** | El objeto actual: `this.color` (campo) vs `color` (parámetro) |
| **`this(...)`** | Llama a otro constructor de la misma clase (debe ser la **primera** línea) |
| **Constructor por defecto** | Lo agrega el compilador **solo si no escribes ningún constructor** |

```java
public class Car {
    public Car() { this("white"); }              // encadenamiento de constructores
    public Car(String color) { this.color = color; }
    public void Car() { }                        // ⚠ un MÉTODO llamado Car (tiene tipo de retorno), ¡no un constructor!
}
```

## 2. Encapsulamiento y modificadores de acceso

![Anillos concéntricos: private (solo la clase) dentro de paquete (mismo paquete) dentro de protected (más subclases) dentro de public (todos)](access.es.svg)

| Modificador | Misma clase | Mismo paquete | Subclase en otro paquete | Todos |
| --- | --- | --- | --- | --- |
| `private` | ✅ | ❌ | ❌ | ❌ |
| *(ninguno)* paquete | ✅ | ✅ | ❌ | ❌ |
| `protected` | ✅ | ✅ | ✅ (por herencia) | ❌ |
| `public` | ✅ | ✅ | ✅ | ✅ |

**Encapsulamiento** = campos `private`, acceso mediante métodos que **protegen las reglas**:

```java
public void withdraw(BigDecimal amount) {
    if (amount.compareTo(balance) > 0) throw new IllegalArgumentException("Insufficient funds");
    balance = balance.subtract(amount);         // nadie puede poner balance = -500 desde afuera
}
```

## 3. static: pertenece a la clase, no al objeto

```java
public class Car {
    private static int created = 0;    // UNA copia compartida por todos los carros
    private final String plate;        // una copia POR carro

    public Car(String plate) {
        this.plate = plate;
        created++;
    }

    public static int getCreated() {   // se llama sobre la clase: Car.getCreated()
        // return plate;               ❌ un método estático no tiene 'this': no ve los campos de instancia
        return created;
    }
}
```

## 4. Orden de inicialización

![Para new Child(): 1 bloque static de Parent, 2 bloque static de Child (solo la primera vez), 3 campos y bloques de instancia de Parent, 4 constructor de Parent, 5 campos y bloques de instancia de Child, 6 constructor de Child](init-order.es.svg)

```java
public class Demo {
    static { System.out.print("A "); }      // inicializador estático: una vez por clase
    { System.out.print("B "); }             // inicializador de instancia: cada objeto nuevo
    Demo() { System.out.print("C "); }

    public static void main(String[] args) {
        new Demo(); new Demo();             // imprime: A B C B C
    }
}
```

## 5. Sobrecarga: mismo nombre, distintos parámetros

```java
void print(int x)        { … }
void print(long x)       { … }
void print(String s)     { … }
void print(int... nums)  { … }
// int print(int x)      ❌ solo cambia el tipo de retorno: NO es una sobrecarga
```

Cuando varias sobrecargas podrían servir, Java elige en este orden: **1. tipo exacto → 2. ampliación (`int`→`long`) → 3. boxing (`int`→`Integer`) → 4. varargs**. `print(5)` llama a `print(int)`; sin ella, a `print(long)`.

## 6. Java siempre pasa por valor

```java
static void reset(int n)       { n = 0; }                  // solo cambia la copia
static void rename(Dog d)      { d.setName("Max"); }       // copia de la FLECHA → mismo objeto ✅ se ve
static void replace(Dog d)     { d = new Dog("Bob"); }     // mueve la copia de la flecha → no se ve
```

## 7. Herencia y polimorfismo

Presiona **Play**:

```widget
{ "type": "uml", "src": "oop-uml.json" }
```

**Reglas de sobrescritura** (el examen revisa cada una):

| Regla | ✅ Permitido | ❌ Error de compilación |
| --- | --- | --- |
| Mismo nombre y parámetros | `speak()` | `speak(String)` es una **sobrecarga**, no una sobrescritura |
| Acceso | Igual o **más** abierto (`protected` → `public`) | Más restrictivo (`public` → `protected`) |
| Tipo de retorno | Igual o un **subtipo** (covariante: `Number` → `Integer`) | Un supertipo o un tipo no relacionado |
| Excepciones checked | Las mismas, más específicas, o ninguna | Nuevas o más amplias (`IOException` → `Exception`) |
| Métodos `static` | Se **ocultan**, no se sobrescriben | Mezclar instancia ↔ estático |
| Métodos `final` / `private` | — | No se pueden sobrescribir (`private` ni siquiera se hereda) |

**Compilación vs. ejecución:**

```widget
{ "type": "flow", "src": "dispatch-flow.json" }
```

```java
Animal a = new Dog("Rex");      // upcast: automático (un Dog ES un Animal)
Dog d = (Dog) a;                // downcast: explícito, se verifica en ejecución
Cat c = (Cat) a;                // compila, pero 💥 ClassCastException en ejecución
String s = (String) a;          // ❌ no compila: String y Animal no están relacionados

super.speak();                  // dentro de Dog: llama a la versión del padre
```

## 8. La clase Object

Toda clase extiende `Object` de forma implícita. Sobrescribe estos tres en tus propias clases:

| Método | Comportamiento por defecto | Sobrescríbelo para |
| --- | --- | --- |
| `toString()` | `Car@1b6d3586` | Una descripción legible |
| `equals(Object o)` | Igual que `==` (mismo objeto) | Comparar **valores** |
| `hashCode()` | Basado en la identidad del objeto | Ser consistente con `equals` |

> 🎯 Si dos objetos son `equals`, **deben** tener el mismo `hashCode`, o `HashMap`/`HashSet` se rompen. (Más en *Colecciones*.)

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| Constructor con tipo de retorno | Es un método, no un constructor |
| Sin constructor por defecto | El compilador lo agrega solo si no escribiste **ninguno** |
| Padre sin constructor sin argumentos | Los constructores hijos deben llamar a `super(args)` explícitamente |
| `this(...)` / `super(...)` | Deben ser la **primera** sentencia; no puedes tener ambos |
| Método estático usando campos de instancia | No compila (no hay `this`) |
| Sobrecarga vs sobrescritura | Distintos parámetros = sobrecarga; el tipo de retorno solo no cuenta |
| Acceso/excepciones al sobrescribir | No puede ser más restrictivo ni lanzar excepciones checked más amplias |
| Métodos y campos estáticos | Se ocultan, se resuelven por el tipo de la **referencia** |
| Métodos de instancia | Se resuelven por el tipo del **objeto** en ejecución |
| Cast entre clases no relacionadas | Error de compilación; relacionadas pero equivocadas → `ClassCastException` |
| Paso por valor | Reasignar un parámetro nunca afecta a quien llama |
| `protected` en otro paquete | Accesible por herencia (`this.x`), no a través de cualquier otra referencia |

## Puntos clave

- **Clase** = plano; **objeto** = instancia con su propio estado, creada con `new`.
- **Encapsulamiento**: campos `private`, métodos públicos que hacen cumplir las reglas.
- `static` pertenece a la clase; los miembros de instancia pertenecen a cada objeto.
- Inicialización: **static (padre → hijo), luego instancia + constructor del padre, luego del hijo**.
- **Sobrecarga** = mismo nombre, distintos parámetros; **sobrescritura** = misma firma en una subclase.
- **Polimorfismo**: el tipo de la referencia decide qué puedes llamar; el objeto decide qué corre.
- Java **pasa por valor** (en las referencias, se copia la flecha).

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```

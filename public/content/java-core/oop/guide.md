# Object-Oriented Programming

> **In one sentence:** a **class** is a blueprint and an **object** is a thing built from it; OOP organizes code around objects that **hide their data** (encapsulation), **reuse** a parent's code (inheritance) and **answer the same call in their own way** (polymorphism).

**OCP 1Z0-830 coverage:** classes, fields, methods and constructors; initialization order; access modifiers; `static`; overloading and overriding rules; pass-by-value; inheritance, `super` and `this`; polymorphism and casting; `final`; the `Object` methods.

## 1. Classes and objects

![The Car class as a blueprint and three objects created from it, each with its own color and speed](class-object.svg)

```java
public class Car {
    // FIELDS: the state of each object
    private String color;
    private int speed;

    // CONSTRUCTOR: runs once, when the object is created
    public Car(String color) {
        this.color = color;        // 'this' = the object being built
    }

    // METHODS: the behavior
    public void accelerate() {
        speed += 10;
    }

    public int getSpeed() { return speed; }
}

Car car1 = new Car("red");         // 'new' creates an object in the heap
Car car2 = new Car("blue");
car1.accelerate();                 // only car1 changes
```

| Concept | Meaning |
| --- | --- |
| **Field** | A variable that belongs to the object (its state) |
| **Method** | A function that belongs to the class (its behavior) |
| **Constructor** | Same name as the class, **no return type**; initializes the object |
| **`this`** | The current object: `this.color` (field) vs `color` (parameter) |
| **`this(...)`** | Calls another constructor of the same class (must be the **first** line) |
| **Default constructor** | Added by the compiler **only if you write no constructor at all** |

```java
public class Car {
    public Car() { this("white"); }              // constructor chaining
    public Car(String color) { this.color = color; }
    public void Car() { }                        // ⚠ a METHOD named Car (has a return type), not a constructor!
}
```

## 2. Encapsulation and access modifiers

![Concentric rings: private (only the class) inside package (same package) inside protected (plus subclasses) inside public (everyone)](access.svg)

| Modifier | Same class | Same package | Subclass in another package | Everyone |
| --- | --- | --- | --- | --- |
| `private` | ✅ | ❌ | ❌ | ❌ |
| *(none)* package | ✅ | ✅ | ❌ | ❌ |
| `protected` | ✅ | ✅ | ✅ (through inheritance) | ❌ |
| `public` | ✅ | ✅ | ✅ | ✅ |

**Encapsulation** = fields `private`, access through methods that **protect the rules**:

```java
public void withdraw(BigDecimal amount) {
    if (amount.compareTo(balance) > 0) throw new IllegalArgumentException("Insufficient funds");
    balance = balance.subtract(amount);         // nobody can set balance = -500 from outside
}
```

## 3. static: belongs to the class, not to the object

```java
public class Car {
    private static int created = 0;    // ONE copy shared by all cars
    private final String plate;        // one copy PER car

    public Car(String plate) {
        this.plate = plate;
        created++;
    }

    public static int getCreated() {   // called on the class: Car.getCreated()
        // return plate;               ❌ a static method has no 'this': it can't see instance fields
        return created;
    }
}
```

## 4. Initialization order

![For new Child(): 1 static block of Parent, 2 static block of Child (only the first time), 3 Parent fields and instance blocks, 4 Parent constructor, 5 Child fields and instance blocks, 6 Child constructor](init-order.svg)

```java
public class Demo {
    static { System.out.print("A "); }      // static initializer: once per class
    { System.out.print("B "); }             // instance initializer: every new object
    Demo() { System.out.print("C "); }

    public static void main(String[] args) {
        new Demo(); new Demo();             // prints: A B C B C
    }
}
```

## 5. Overloading: same name, different parameters

```java
void print(int x)        { … }
void print(long x)       { … }
void print(String s)     { … }
void print(int... nums)  { … }
// int print(int x)      ❌ only the return type differs: NOT an overload
```

When several overloads could match, Java picks in this order: **1. exact type → 2. widening (`int`→`long`) → 3. boxing (`int`→`Integer`) → 4. varargs**. `print(5)` calls `print(int)`; without it, `print(long)`.

## 6. Java is always pass-by-value

```java
static void reset(int n)       { n = 0; }                  // changes the copy only
static void rename(Dog d)      { d.setName("Max"); }       // copy of the ARROW → same object ✅ visible
static void replace(Dog d)     { d = new Dog("Bob"); }     // moves the copy of the arrow → not visible
```

## 7. Inheritance and polymorphism

Press **Play**:

```widget
{ "type": "uml", "src": "oop-uml.json" }
```

**Overriding rules** (the exam checks every one):

| Rule | ✅ Allowed | ❌ Compile error |
| --- | --- | --- |
| Same name and parameters | `speak()` | `speak(String)` is an **overload**, not an override |
| Access | Same or **more** open (`protected` → `public`) | More restrictive (`public` → `protected`) |
| Return type | Same or a **subtype** (covariant: `Number` → `Integer`) | A supertype or unrelated type |
| Checked exceptions | Same, narrower, or none | New or broader (`IOException` → `Exception`) |
| `static` methods | Are **hidden**, not overridden | Instance ↔ static mix |
| `final` / `private` methods | — | Can't be overridden (`private` isn't even inherited) |

**Compile time vs. runtime:**

```widget
{ "type": "flow", "src": "dispatch-flow.json" }
```

```java
Animal a = new Dog("Rex");      // upcast: automatic (a Dog IS an Animal)
Dog d = (Dog) a;                // downcast: explicit, checked at runtime
Cat c = (Cat) a;                // compiles, but 💥 ClassCastException at runtime
String s = (String) a;          // ❌ doesn't compile: String and Animal are unrelated

super.speak();                  // inside Dog: call the parent's version
```

## 8. The Object class

Every class extends `Object` implicitly. Override these three in your own classes:

| Method | Default behavior | Override to |
| --- | --- | --- |
| `toString()` | `Car@1b6d3586` | A readable description |
| `equals(Object o)` | Same as `==` (same object) | Compare **values** |
| `hashCode()` | Based on the object identity | Be consistent with `equals` |

> 🎯 If two objects are `equals`, they **must** have the same `hashCode`, or `HashMap`/`HashSet` break. (More in *Collections*.)

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| Constructor with a return type | It's a method, not a constructor |
| No default constructor | The compiler adds one only if you wrote **none** |
| Parent without a no-arg constructor | Child constructors must call `super(args)` explicitly |
| `this(...)` / `super(...)` | Must be the **first** statement; you can't have both |
| Static method using instance fields | Doesn't compile (no `this`) |
| Overload vs override | Different parameters = overload; return type alone doesn't count |
| Overriding access/exceptions | Can't be more restrictive or throw broader checked exceptions |
| Static methods and fields | Hidden, resolved by the **reference** type |
| Instance methods | Resolved by the **object** type at runtime |
| Casting unrelated classes | Compile error; related but wrong → `ClassCastException` |
| Pass-by-value | Reassigning a parameter never affects the caller |
| `protected` in another package | Accessible through inheritance (`this.x`), not through any other object reference |

## Key takeaways

- **Class** = blueprint; **object** = instance with its own state, created with `new`.
- **Encapsulation**: `private` fields, public methods that enforce the rules.
- `static` belongs to the class; instance members belong to each object.
- Initialization: **static (parent → child), then parent instance + constructor, then child**.
- **Overload** = same name, different parameters; **override** = same signature in a subclass.
- **Polymorphism**: the reference type decides what you can call; the object decides what runs.
- Java is **pass-by-value** (for references, the arrow is copied).

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```

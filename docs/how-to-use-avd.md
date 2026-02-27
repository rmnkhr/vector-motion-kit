# How to use Animated Vector Drawables (AVD)

Animated Vector Drawables (AVD) allow you to animate vector graphics in Android. In **Jetpack Compose**, you can play these animations using the `AnimatedImageVector` API.

---

## Section 1: AVD for Button (One Click)

### Description

- Animation plays **once per click**
- Triggered by a **button click**
- Uses `AnimatedImageVector` to load the AVD resource
- Uses `rememberAnimatedVectorPainter` to render the animated state

### Code Example

```kotlin
@Composable
fun AnimatedButtonExample() {
    val image = AnimatedImageVector.animatedVectorResource(
        R.drawable.avd_example
    )
    var atEnd by remember { mutableStateOf(false) }

    IconButton(onClick = { atEnd = !atEnd }) {
        Icon(
            painter = rememberAnimatedVectorPainter(image, atEnd),
            contentDescription = "Animated Icon"
        )
    }
}
```

### How It Works

| Component | Purpose |
|-----------|---------|
| `AnimatedImageVector.animatedVectorResource()` | Loads the AVD from `res/drawable/` |
| `rememberAnimatedVectorPainter()` | Creates a painter that animates between start and end states |
| `atEnd` boolean | Controls the animation direction (forward when `true`, reverse when `false`) |

### Key Points

- **No XML required** — Everything is handled in Compose
- **Reversible** — Clicking again reverses the animation
- **Auto-plays** — The animation starts immediately when `atEnd` changes

---

*Based on official guidance from [Android Developers](https://developer.android.com/develop/ui/compose/animation/drawable)*

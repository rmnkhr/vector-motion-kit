import CodeBlock from './CodeBlock';

const buttonClickCode = `@Composable
fun PlayAvdOnClickOnce() {
    val image = AnimatedImageVector.animatedVectorResource(
        R.drawable.ic_success_animated
    )
    var atEnd by remember { mutableStateOf(false) }

    Image(
        painter = rememberAnimatedVectorPainter(image, atEnd),
        contentDescription = "Success animation",
        modifier = Modifier.clickable {
            atEnd = true
        },
        contentScale = ContentScale.Fit
    )
}`;

const switchCode = `@Composable
fun AvdWithSwitch() {
    val image = AnimatedImageVector.animatedVectorResource(
        R.drawable.ic_toggle_animated
    )
    var isOn by remember { mutableStateOf(false) }

    Row(verticalAlignment = Alignment.CenterVertically) {

        Image(
            painter = rememberAnimatedVectorPainter(image, isOn),
            contentDescription = "Toggle animation",
            contentScale = ContentScale.Fit
        )

        Switch(
            checked = isOn,
            onCheckedChange = { isOn = it }
        )
    }
}`;

export default function DocsPage() {
    return (
        <div className="docs-page">
            <h1 className="docs-title">How to use Animated Vector Drawables (AVD)</h1>

            <p className="docs-intro">
                AVD stands for Animated Vector Drawable. It is used in Android and is supported in Jetpack Compose. Animation is controlled by state.
            </p>

            <section className="docs-section">
                <h2 className="docs-section-title">Play AVD On Click Once</h2>
                <p className="docs-text">
                    Animation plays once per click. Controlled by a Boolean state. Uses AnimatedImageVector and rememberAnimatedVectorPainter.
                </p>
                <CodeBlock code={buttonClickCode} language="kotlin" />
            </section>

            <section className="docs-section">
                <h2 className="docs-section-title">AVD With Switch</h2>
                <p className="docs-text">
                    Animation is controlled by Boolean state. Animates forward when ON. Animates backward when OFF.
                </p>
                <CodeBlock code={switchCode} language="kotlin" />
            </section>
            <div className="docs-spacer" />
        </div>
    );
}

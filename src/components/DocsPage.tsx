import CodeBlock from './CodeBlock';

const buttonClickCode = `@Composable
fun FavoriteIcon() {
    val image = AnimatedImageVector.animatedVectorResource(
        R.drawable.avd_favorite
    )

    var isFavorite by remember { mutableStateOf(false) }

    Icon(
        painter = rememberAnimatedVectorPainter(image, isFavorite),
        contentDescription = "Favorite",
        modifier = Modifier
            .size(32.dp)
            .clickable { isFavorite = !isFavorite }
    )
}`;

const switchCode = `val image = AnimatedImageVector.animatedVectorResource(
    R.drawable.avd_switch
)
var isOn by remember { mutableStateOf(false) }

Row(verticalAlignment = Alignment.CenterVertically) {
    Icon(
        painter = rememberAnimatedVectorPainter(image, isOn),
        contentDescription = "Animated Switch"
    )
    Switch(
        checked = isOn,
        onCheckedChange = { isOn = it }
    )
}`;

export default function DocsPage() {
    return (
        <div className="docs-page">
            <h1 className="docs-title">How to use Animated Vector Drawables (AVD)</h1>

            <p className="docs-intro">
                AVD stands for Animated Vector Drawable. It is used in Android and is supported in Jetpack Compose. Animation is controlled by state.
            </p>

            <section className="docs-section">
                <h2 className="docs-section-title">AVD for Button (One Click)</h2>
                <p className="docs-text">
                    Animation plays once per click. Controlled by a Boolean state. Uses AnimatedImageVector and rememberAnimatedVectorPainter.
                </p>
                <CodeBlock code={buttonClickCode} language="kotlin" />
            </section>

            <section className="docs-section">
                <h2 className="docs-section-title">AVD for Switch (On / Off)</h2>
                <p className="docs-text">
                    Animation is controlled by Boolean state. Animates forward when ON. Animates backward when OFF.
                </p>
                <CodeBlock code={switchCode} language="kotlin" />
            </section>
            <div className="docs-spacer" />
        </div>
    );
}

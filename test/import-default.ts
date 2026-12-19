// Compile separately. Importing Html anywhere augments the whole TS program.
import Konva from 'konva';
import Core from 'konva/lib/Core';

// @ts-expect-error the default import does not register Html
new Konva.Html();
// @ts-expect-error Core also requires the shape import
new Core.Html();

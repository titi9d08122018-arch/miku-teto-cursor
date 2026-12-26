import Cocoa
import Foundation

// Lightweight macOS global mouse click, drag & scroll monitor.
// Uses NSEvent.addGlobalMonitorForEvents + CGEventSource.buttonState fallback
// so left/right/middle clicks, drags, and scroll work reliably across macOS apps.

setbuf(stdout, nil)

final class InputMonitor {
    private var lastLeftDown: TimeInterval = 0
    private var lastLeftUp: TimeInterval = 0
    private var lastRightDown: TimeInterval = 0
    private var lastRightUp: TimeInterval = 0
    private var lastMiddleDown: TimeInterval = 0
    private var lastScrollEmit: TimeInterval = 0

    private var prevLeft = false
    private var prevRight = false
    private var prevMiddle = false

    private func emit(_ json: String) {
        print(json)
        fflush(stdout)
    }

    private func now() -> TimeInterval {
        ProcessInfo.processInfo.systemUptime
    }

    func emitLeftDown() {
        let t = now()
        if t - lastLeftDown < 0.045 { return }
        lastLeftDown = t
        prevLeft = true
        emit("{\"type\":\"leftDown\"}")
    }

    func emitLeftUp() {
        let t = now()
        if t - lastLeftUp < 0.045 { return }
        lastLeftUp = t
        prevLeft = false
        emit("{\"type\":\"leftUp\"}")
    }

    func emitRightDown() {
        let t = now()
        if t - lastRightDown < 0.045 { return }
        lastRightDown = t
        prevRight = true
        emit("{\"type\":\"rightDown\"}")
    }

    func emitRightUp() {
        let t = now()
        if t - lastRightUp < 0.045 { return }
        lastRightUp = t
        prevRight = false
        emit("{\"type\":\"rightUp\"}")
    }

    func emitMiddleDown() {
        let t = now()
        if t - lastMiddleDown < 0.045 { return }
        lastMiddleDown = t
        prevMiddle = true
        emit("{\"type\":\"middleDown\"}")
    }

    func emitScroll(dy: CGFloat) {
        let t = now()
        if t - lastScrollEmit < 0.14 { return }
        lastScrollEmit = t
        let rounded = Int((dy * 10.0).rounded())
        emit("{\"type\":\"scroll\",\"dy\":\(rounded)}")
    }

    func start() {
        // Exit cleanly if parent closes stdin pipe
        DispatchQueue.global(qos: .utility).async {
            var buf = [UInt8](repeating: 0, count: 64)
            while true {
                let n = read(STDIN_FILENO, &buf, buf.count)
                if n <= 0 {
                    exit(0)
                }
            }
        }

        let mask: NSEvent.EventTypeMask = [
            .leftMouseDown,
            .leftMouseUp,
            .rightMouseDown,
            .rightMouseUp,
            .otherMouseDown,
            .otherMouseUp,
            .scrollWheel
        ]

        NSEvent.addGlobalMonitorForEvents(matching: mask) { [weak self] event in
            guard let self = self else { return }
            switch event.type {
            case .leftMouseDown:
                self.emitLeftDown()
            case .leftMouseUp:
                self.emitLeftUp()
            case .rightMouseDown:
                self.emitRightDown()
            case .rightMouseUp:
                self.emitRightUp()
            case .otherMouseDown:
                self.emitMiddleDown()
            case .otherMouseUp:
                self.prevMiddle = false
            case .scrollWheel:
                if abs(event.scrollingDeltaY) > 0.5 || abs(event.scrollingDeltaX) > 0.5 {
                    self.emitScroll(dy: event.scrollingDeltaY)
                }
            default:
                break
            }
        }

        // CGEventSource fallback polling at ~30Hz (guarantees clicks/drags even if an app blocks global monitors)
        Timer.scheduledTimer(withTimeInterval: 0.032, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            let leftNow = CGEventSource.buttonState(.combinedSessionState, button: .left)
            let rightNow = CGEventSource.buttonState(.combinedSessionState, button: .right)
            let midNow = CGEventSource.buttonState(.combinedSessionState, button: .center)

            if leftNow && !self.prevLeft {
                self.emitLeftDown()
            } else if !leftNow && self.prevLeft {
                self.emitLeftUp()
            }

            if rightNow && !self.prevRight {
                self.emitRightDown()
            } else if !rightNow && self.prevRight {
                self.emitRightUp()
            }

            if midNow && !self.prevMiddle {
                self.emitMiddleDown()
            } else if !midNow && self.prevMiddle {
                self.prevMiddle = false
            }
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let monitor = InputMonitor()
monitor.start()
app.run()

import UIKit
import WebKit
import Capacitor
import GoogleSignIn

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("--studio-test") {
            runStudioTest(remaining: 40)
        }
        #endif
        return true
    }

    #if DEBUG && targetEnvironment(simulator)
    private func runStudioTest(remaining: Int) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
            guard let view = (self.window?.rootViewController as? CAPBridgeViewController)?.webView else {
                if remaining > 0 { self.runStudioTest(remaining: remaining - 1) }
                return
            }
            let js = """
            (() => {
              const get = id => document.getElementById(id);
              if (!get('guest') || !get('canvas')?.width) return 'WAIT';
              if (typeof window.Capacitor?.Plugins?.StudioAppleLogin?.authorize !== 'function') return 'FAIL Apple bridge';
              get('guest').click();
              get('Captions').click();
              get('manualCue').click();
              get('cueBody').value = 'Check transcript';
              get('saveCue').click();
              get('selectVisible').click();
              get('makeCut').click();
              get('commitCut').click();
              if (get('cueBody').value !== 'Check transcript') return 'FAIL transcript';
              for (let i=0;i<3;i++) get('undo').click();
              if (get('cueBody')) return 'FAIL caption undo';
              get('back').click();
              for (const tab of ['Filters','Effects','Animate']) {
                get(tab).click();
                const selector = '[data-style="' + ({Filters:21,Effects:29,Animate:22})[tab] + '"]';
                const tile = document.querySelector(selector);
                if (!tile) return 'FAIL ' + tab;
                tile.click();
                get('back').click();
                if (document.querySelector(selector)?.getAttribute('aria-pressed') !== 'true') return 'FAIL applying ' + tab;
                get('undo').click();
              }
              get('Text').click();
              get('addText').click();
              if (!document.querySelector('textarea')) return 'FAIL title';
              get('fold').click();
              get('copy').click();
              if (document.querySelectorAll('.clip').length !== 2) return 'FAIL timeline';
              get('undo').click();
              if (document.querySelectorAll('.clip').length !== 1) return 'FAIL undo';
              get('AI Cut').click();
              get('analyze').click();
              const timer = setInterval(() => {
                if (!get('apply')) return;
                clearInterval(timer);
                const reorder=document.querySelector('#suggestions button:not(:disabled)');
                if (!reorder) return;
                reorder.click();
                get('hook').click();
                get('flowOrder').value = 'Match colors';
                get('autoTransition').value = 'Adaptive';
                const trim = document.querySelector('#suggestions details input');
                trim.value = '0.1';
                trim.dispatchEvent(new Event('change'));
                if (trim.value !== '0.1') return;
                get('rhythm').value = 'Accelerate';
                get('fitCut').value = '4';
                get('fitCut').dispatchEvent(new Event('input'));
                get('autoMoves').value = 'Alternate zoom';
                get('apply').click();
                if (!get('length').textContent.includes('00:04:00') || document.querySelectorAll('.clip').length < 2) return;
                get('Keyframes').click();
                if (document.querySelectorAll('[data-point]').length !== 2) return;
                document.querySelectorAll('[data-point]')[1].click();
                if (get('cam-zoom').value !== '123') return;
                get('Transitions').click();
                if (!document.querySelector('[data-join="25"][aria-pressed="true"]')) return;
                const oldLength = get('length').textContent;
                document.querySelector('[data-join="0"]').click();
                if (get('length').textContent === oldLength) return;
                get('undo').click();
                document.querySelector('[data-join="21"]').click();
                get('back').click();
                if (!document.querySelector('[data-join="21"][aria-pressed="true"]')) return;
                get('undo').click();
                get('undo').click();
                get('load').click();
              }, 100);
              return 'CHECK_PROJECTS';
            })()
            """
            view.evaluateJavaScript(js) { result, error in
                let status = result as? String ?? error?.localizedDescription ?? "FAIL missing result"
                if status == "CHECK_PROJECTS" {
                    self.checkProjects(view, remaining: 60)
                    return
                }
                if remaining > 0 && status == "WAIT" {
                    self.runStudioTest(remaining: remaining - 1)
                } else {
                    try? status.write(to: FileManager.default.temporaryDirectory.appendingPathComponent("studio-result"), atomically: true, encoding: .utf8)
                }
            }
        }
    }
    private func checkProjects(_ view: WKWebView, remaining: Int) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
            let js = "!!document.querySelector('dialog[open] #archive') && document.getElementById('restoreProject')?.type === 'file'"
            view.evaluateJavaScript(js) { result, _ in
                let ready = result as? Bool == true
                if !ready && remaining > 0 {
                    self.checkProjects(view, remaining: remaining - 1)
                    return
                }
                let message = ready ? "PASS WebKit editor, styling, highlights, guest, titles, duplicate, undo and project controls" : "FAIL projects"
                try? message.write(to: FileManager.default.temporaryDirectory.appendingPathComponent("studio-result"), atomically: true, encoding: .utf8)
            }
        }
    }
    #endif

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        if StudioGoogleLogin.enabled && GIDSignIn.sharedInstance.handle(url) { return true }
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

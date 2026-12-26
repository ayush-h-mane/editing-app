import UIKit
import Capacitor
import AuthenticationServices
import CryptoKit
import GoogleSignIn

final class StudioBridge: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        if StudioGoogleLogin.enabled {
            bridge?.registerPluginInstance(StudioGoogleLogin())
        }
        if Bundle.main.object(forInfoDictionaryKey: "SpliceleafAppleLogin") as? String == "YES" {
            bridge?.registerPluginInstance(StudioAppleLogin())
        }
    }
}

@objc(StudioGoogleLogin)
public final class StudioGoogleLogin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StudioGoogleLogin"
    public let jsName = "StudioGoogleLogin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authorize", returnType: CAPPluginReturnPromise)
    ]
    static var enabled: Bool {
        guard let ios = Bundle.main.object(forInfoDictionaryKey: "GIDClientID") as? String,
              let web = Bundle.main.object(forInfoDictionaryKey: "GIDServerClientID") as? String else { return false }
        return ios != web && [ios, web].allSatisfy { $0.hasSuffix(".apps.googleusercontent.com") }
    }
    private var active = false
    @objc func authorize(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard Self.enabled, !self.active, let presenting = self.bridge?.viewController,
                  let nonce = call.getString("nonce"), nonce.utf8.count == 64 else {
                call.reject("Google sign-in cannot start."); return
            }
            self.active = true
            let digest = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
            GIDSignIn.sharedInstance.signIn(withPresenting: presenting, hint: nil, additionalScopes: nil, nonce: digest) { result, error in
                self.active = false
                guard error == nil, let token = result?.user.idToken?.tokenString, !token.isEmpty else {
                    call.reject("Google sign-in was cancelled or failed."); return
                }
                // Supabase owns the session. Do not leave a second local SDK session.
                GIDSignIn.sharedInstance.signOut()
                call.resolve(["token": token])
            }
        }
    }
}

@objc(StudioAppleLogin)
public final class StudioAppleLogin: CAPPlugin, CAPBridgedPlugin,
    ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public let identifier = "StudioAppleLogin"
    public let jsName = "StudioAppleLogin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authorize", returnType: CAPPluginReturnPromise)
    ]
    private var pending: CAPPluginCall?
    private var controller: ASAuthorizationController?
    private var anchor: UIWindow?

    @objc func authorize(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pending == nil else { call.reject("Apple sign-in is already open."); return }
            guard let window = self.bridge?.viewController?.view.window,
                  let nonce = call.getString("nonce"), nonce.utf8.count == 64 else {
                call.reject("Apple sign-in cannot start."); return
            }
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.email]
            request.nonce = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
            let flow = ASAuthorizationController(authorizationRequests: [request])
            self.anchor = window
            self.pending = call
            self.controller = flow
            flow.delegate = self
            flow.presentationContextProvider = self
            flow.performRequests()
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        return anchor ?? ASPresentationAnchor()
    }

    private func finish(_ flow: ASAuthorizationController) -> CAPPluginCall? {
        guard flow === controller else { return nil }
        defer { pending = nil; controller = nil; anchor = nil }
        return pending
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = finish(controller) else { return }
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = credential.identityToken,
              let token = String(data: data, encoding: .utf8), !token.isEmpty else {
            call.reject("Apple returned no identity token."); return
        }
        call.resolve(["token": token])
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        finish(controller)?.reject((error as? ASAuthorizationError)?.code == .canceled
            ? "Apple sign-in cancelled." : "Apple sign-in failed. Please try again.")
    }
}

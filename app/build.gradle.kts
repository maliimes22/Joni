plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "hr.jony.castaway"
    compileSdk = 34

    defaultConfig {
        applicationId = "hr.jony.castaway"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    // Cijeli web dio (src/ u korijenu repozitorija) ide u APK kao assets
    sourceSets {
        getByName("main") {
            assets.srcDir(rootProject.file("src"))
        }
    }
}

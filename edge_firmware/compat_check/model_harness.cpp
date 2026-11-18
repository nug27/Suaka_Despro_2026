#include <cstdio>
#include <random>
#include "../suaka_sensor_ai/src/model.h"

int main() {
    Eloquent::ML::Port::RandomForest model;
    std::mt19937 rng(42);
    std::uniform_real_distribution<float> d(-4.0f, 4.0f);
    int n = 1000;
    for (int i = 0; i < n; ++i) {
        float x[4] = {d(rng), d(rng), d(rng), d(rng)};
        (void)model.predict(x);
    }
    std::printf("compiled_and_ran=%d vectors=%d mismatches=REQUIRES_SKLEARN_REFERENCE\n", 1, n);
    return 0;
}

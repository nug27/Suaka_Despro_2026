#pragma once
#include <stdint.h>
#include <stddef.h>
namespace suaka {
struct Sample { uint32_t t_ms; float ir, ax, ay, az, gsr_raw, temp_c; };
struct Result { bool valid, motion; float hr, hr_d, p_stress, confidence; const char* status; const char* reason; };
class Pipeline { public: Pipeline(); void reset(); bool push(const Sample&); Result result() const; private: Sample b_[6000]; size_t n_; Result r_; };
}

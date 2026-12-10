import React from 'react';
import { useState, useEffect } from 'react';

import PropTypes from 'prop-types';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import AutoModeIcon from '@mui/icons-material/AutoMode';

import { gaEvents } from '../analytics';

const REFRESH_RATE = 30; // 30 seconds

function CircularProgressWithLabel({ value, secondsLeft }) {
  return (
    <Box sx={{ position: 'relative', display: 'inline-flex' }}>
      <CircularProgress 
        variant="determinate"
        color="secondary"
        value={value}
      />
      <Box
        sx={{
          top: 0,
          left: 0,
          bottom: 0,
          right: 0,
          position: 'absolute',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        { (value > 99) ?
          <AutoModeIcon color="secondary"/>
        :
          <Typography variant="caption" component="div" sx={{ color: '#ffffff' }}>
            {secondsLeft}
          </Typography>
        } 
      </Box>
    </Box>
  );
}

CircularProgressWithLabel.propTypes = {
  /**
   * The value of the progress indicator for the determinate variant.
   * Value between 0 and 100.
   * @default 0
   */
  value: PropTypes.number.isRequired,
  secondsLeft: PropTypes.number.isRequired,
};

export default function RefreshTimer({handleRefresh}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (elapsed >= REFRESH_RATE) {
      gaEvents.eventOccurred("arrival refresh");
      handleRefresh(true);
      setElapsed(0);
    }
  }, [elapsed, handleRefresh]);

  const progress = Math.min(100, (elapsed / REFRESH_RATE) * 100);
  const secondsLeft = Math.max(0, REFRESH_RATE - elapsed);

  return <CircularProgressWithLabel value={progress} secondsLeft={secondsLeft} />;
}